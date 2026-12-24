// Offline transport checks. Use different sentinels for each speaker so a
// passing classification cannot hide a leak from a previous message.
import assert from "node:assert/strict"
import { matches } from "../../session/engine.ts"
import type { Context } from "../../session/context.ts"
import { normalize } from "../../session/hosts.ts"
import { localInput, scenarioQuestion } from "../../session/scenario.ts"
import { planSessionRequests } from "../../src/decision-model.ts"
import type { Event,Rule } from "../../session/types.ts"
import { node,stop } from "./contextual-fixture.ts"
import { prompt,answers,annotated,assent,scenarioInput } from "./experience/scenario-harness.ts"

const offer="I finished the guide. Should I implement it?"
const answer="Current user reply"
const proposal={session_id:"PRIVATE",hook_event_name:"Stop",last_assistant_message:offer}
const native=(input:string)=>normalize(prompt(input),"codex")!.event!
const pairs=answers([offer,answer])
const note=annotated(offer,answer)
const ready=(text:string)=>JSON.stringify({hook_event_name:"UserPromptSubmit",prompt:text})
const project=(text:string)=>scenarioInput(prompt(text),"codex")
assert.equal(project(pairs),ready(answer))
assert.equal(project(note),ready(answer))
assert.equal(project(annotated(offer,answer,"Wait until Monday.")),ready(answer+"\nWait until Monday."))
assert.equal(project(answers([offer,"Yes."],["Other question","No."])),ready("Yes.\nNo."))
assert.equal(scenarioInput(proposal,"codex"),JSON.stringify({hook_event_name:"Stop",last_assistant_message:offer}))
assert.equal(scenarioInput(proposal,"claude"),scenarioInput(proposal,"codex"))
assert.equal(scenarioInput({hookEventName:"PreInvocation",invocationNum:0,conversationId:"A",lastUserInput:answer},"antigravity"),
  JSON.stringify({hookEventName:"PreInvocation",lastUserInput:answer}))
assert.throws(()=>project("<response-annotations>broken</response-annotations>"))
assert.throws(()=>scenarioInput({...proposal,last_assistant_message:undefined},"codex"))
assert.throws(()=>scenarioInput({...prompt(pairs),canceled:true},"codex"))
const plan=(text:string)=>planSessionRequests(project(text),[scenarioQuestion(assent)],{model:"gemini-decision-2",format:"gemini"}).requests[0]!.body
assert.equal(plan(pairs),plan(annotated("Different subject",answer)))
assert.notEqual(plan(pairs),plan(answers([offer,"No."])))

const rules=[
  node("proposal","The agent asks a question.","question"),
  node("response",assent,"prompt",["proposal"]),
  node("ordinary","The user replies.","prompt"),
  {...node("guard","The user replies.","prompt"),when:{event:"prompt" as const}}
]
const first:Context={model:"fixture",live:true}
await matches(rules,[stop(offer)],async(s,q)=>{
  assert.equal(s,localInput(stop(offer)))
  assert.equal(q.length,1)
  return [.99]
},{context:first})
assert(first.next)
for(const [message,applies] of [[pairs,true],[note,true],[answer,true],
  [annotated("Should I implement it?",answer),true],[answers(["Should I implement it?",answer]),true],
  [answers(["Different question",answer]),true],[annotated("Other selection",answer),true],
  [answers([offer,answer],["Unrelated",answer]),false]] as const) {
  const current=native(message)
  const called:string[]=[]
  const got=await matches(rules,[stop(offer),current],async(s,q)=>{
    assert.equal(s,ready(current.text!))
    assert(!s.includes(offer))
    called.push(...q.map(x=>x.label!))
    assert(q.every(x=>x.instructions.startsWith("Does the input imply the following scenario: ") && !x.criteria))
    return q.map(()=>.99)
  },{context:{model:"fixture",live:true,previous:structuredClone(first.next)}})
  assert.equal(got.get("response"),applies)
  assert.equal(called.some(s=>s.includes("[response]")),applies)
  assert(!called.some(s=>s.includes("[proposal]")))
  assert(called.some(s=>s.includes("[guard]")))
  assert(called.some(s=>s.includes("[ordinary]")))
}
for (const input of [pairs,note,answer,annotated("Should I implement it?",answer)]) {
  const current=native(input)
  await matches(rules.slice(0,2),[current],async()=>assert.fail("A reply cannot establish the parent"))
  for (const score of [.01,.5]) {
    const context:Context={model:"fixture",live:true}
    await matches(rules.slice(0,2),[stop(offer)],async()=>[score],{context})
    const result=await matches(rules.slice(0,2),[stop(offer),current],
      async()=>assert.fail("An unmatched or uncertain parent cannot open a reply"),
      {context:{model:"fixture",live:true,previous:context.next}})
    assert.notEqual(result.get("response"),true)
  }
}
// Even an exact quotation cannot choose between competing open branches.
const multiple=[rules[0]!,node("other","The agent asks about timing.","question"),rules[1]!]
const ambiguous:Context={model:"fixture",live:true}
await matches(multiple,[stop(offer)],async()=>[.99,.99],{context:ambiguous})
const replyContext:Context={model:"fixture",live:true,previous:ambiguous.next}
const result=await matches(multiple,[stop(offer),native(note)],async()=>[.99],{context:replyContext})
assert.equal(result.get("response"),undefined)
assert(replyContext.clarify)

// Each semantic fact belongs to its own event. The report is reachable
// only after the prompt and the read. Structural conditions are local.
const sequence:Rule[]=[
  node("asked","Requests an audit.","prompt",[],"",true),
  {...node("read","Reads a guide.","request",["asked"],"",true),when:{tool:"Read"}},
  node("observed","Reports the audit.","stop",["read"])
]
const events:Event[]=[native(note),{kind:"request",call:"secret",tool:"Read",text:"Guide"},
  {kind:"result",call:"secret",tool:"Read",success:true},stop("Report")]
for(const firstScore of [.99,.01,.5]) {
  let previous:Context["previous"]
  const calls:number[]=[]
  for(const [i,event] of events.entries()) {
    const context:Context={model:"test",previous,live:true}
    const result=await matches(sequence,events.slice(0,i+1),async(s,q)=>{
      assert.equal(s,localInput(event))
      assert(!s.includes("secret") && !s.includes(offer))
      calls.push(i)
      return q.map(()=>i===0?firstScore:.99)
    },{context})
    if(i===3) assert.equal(result.get("observed"),firstScore===.99?true:firstScore===.01?false:undefined)
    previous=structuredClone(context.next)
  }
  assert.deepEqual(calls,firstScore===.99 ? [0,1,3] : [0])
}
console.log("Verified implicit traversal across reply formats, ordinary matches, retained facts and three host projections.")
