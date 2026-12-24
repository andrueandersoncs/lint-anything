// Offline transport checks. Use different sentinels for each speaker so a
// passing classification cannot hide a leak from a previous message.
import assert from "node:assert/strict"
import { matches } from "../../session/engine.ts"
import type { Context } from "../../session/context.ts"
import { normalize } from "../../session/hosts.ts"
import { planScenarios, scenarioInput } from "../../session/scenario.ts"
import type { Event,Rule } from "../../session/types.ts"
import { node,stop } from "./contextual-fixture.ts"
import { prompt,answers,annotated,assent } from "./experience/scenario-harness.ts"

const offer="Earlier assistant proposal"
const answer="Current user reply"
const proposal={session_id:"PRIVATE",hook_event_name:"Stop",last_assistant_message:offer}
const native=(input:string)=>normalize(prompt(input),"codex",true)!.event!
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
const plan=(text:string)=>planScenarios(prompt(text),"codex",[assent],{model:"gemini-decision-2",format:"gemini"}).requests[0]!.body
assert.equal(plan(pairs),plan(annotated("Different subject",answer)))
assert.notEqual(plan(pairs),plan(answers([offer,"No."])))

const rules=[
  node("proposal","The agent asks a question.","question"),
  node("response",assent,"prompt",["proposal"]),
  node("ordinary","The user replies.","prompt"),
  {...node("guard","","prompt"),when:{match:"The user replies."}}
]
const first:Context={model:"fixture",live:true}
await matches(rules,[stop(offer)],async(s,q)=>{
  assert.deepEqual(JSON.parse(s.split("\n").at(-1)!),[stop(offer)])
  assert.equal(q.length,1)
  return [.99]
},{context:first})
assert(first.next)
for(const [message,applies] of [[pairs,true],[note,true],[answer,true],
  [answers(["Different question",answer]),false],[annotated("Other selection",answer),false],
  [answers([offer,answer],["Unrelated",answer]),false]] as const) {
  const current=native(message)
  const called:string[]=[]
  const got=await matches(rules,[stop(offer),current],async(s,q)=>{
    const evidence=JSON.parse(s.split("\n").at(-1)!)
    assert.equal(evidence.length,1)
    assert.deepEqual(evidence[0].event ?? evidence[0],{kind:"prompt",text:current.text})
    assert(!s.includes(offer))
    called.push(...q.map(x=>x.instructions))
    return q.map(()=>.99)
  },{context:{model:"fixture",live:true,previous:structuredClone(first.next)}})
  assert.equal(got.get("response"),applies)
  assert.equal(called.some(s=>s.includes("[response]")),applies)
  assert(!called.some(s=>s.includes("[proposal]")))
  assert(called.some(s=>s.includes("[guard]")))
  assert(called.some(s=>s.includes("[ordinary]")))
}
await matches(rules.slice(0,2),[native(pairs)],async()=>assert.fail("The reply cannot establish a missing proposal"))

// A nested temporal test must observe each semantic predicate at that
// event. The Stop reads earlier results without resending their content.
const guarded:Rule={...node("observed","","stop"),when:{all:[
  {after:{all:[{event:"request"},{match:"Reads a guide."},
    {after:{all:[{event:"prompt"},{match:"Requests an audit."}]}}]}},
  {match:"Reports the audit."}
]}}
const events:Event[]=[native(note),{kind:"request",call:"secret",tool:"Read",text:"Guide"},
  {kind:"result",call:"secret",tool:"Read",success:true},stop("Report")]
for(const firstScore of [.99,.01,.5]) {
  let previous:Context["previous"]
  const calls:number[]=[]
  for(const [i,event] of events.entries()) {
    const context:Context={model:"test",previous,live:true}
    const result=await matches([guarded],events.slice(0,i+1),async(s,q)=>{
      const rows=JSON.parse(s.split("\n").at(-1)!)
      assert.equal(rows.length,1)
      assert.equal(rows[0].event.text,event.text)
      assert(!s.includes("secret") && !s.includes(offer))
      calls.push(i)
      return q.map(()=>i===0?firstScore:.99)
    },{context})
    if(i===3) assert.equal(result.get("observed"),firstScore===.99?true:firstScore===.01?false:undefined)
    previous=structuredClone(context.next)
  }
  assert(calls.includes(0))
}
console.log("Verified separate speakers, local reply attribution, ordinary matches, guard witnesses and three host projections.")
