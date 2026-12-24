import assert from "node:assert/strict"
import { Frame } from "../../../session/context.ts"
import { normalize } from "../../../session/hosts.ts"
import { planScenarios, scenarioInput } from "../../../session/scenario.ts"
import type { Event, Rule } from "../../../session/types.ts"

export function prompt(text:string) {
  return {hook_event_name:"UserPromptSubmit",session_id:"PRIVATE_session",turn_id:"PRIVATE_turn",
    event_id:"PRIVATE_event",transcript_path:"/PRIVATE_transcript",token_count:111,prompt:text}
}
export function annotated(text:string,annotation:string,request="") {
  return [
    "# Response annotations:", "PRIVATE_wrapper",
    "<response-annotations>", JSON.stringify([{text,annotation,id:"PRIVATE_id",source:{messageId:"PRIVATE_source"}}]),
    "</response-annotations>","## My request:",request
  ].join("\n")
}
export function answers(...items:[string,string][]) {
  return "<send_user_message_question_reply>"+JSON.stringify(items.map(([question,answer],i)=>
    ({questionItemId:"PRIVATE_"+i,question,answer})))+"</send_user_message_question_reply>"
}

const finish="I can finish the remaining work."
const assess="I can interpret the evaluation results."
const reply="go for it"
const request="Only summarize the findings. Leave the code alone."
// The subject of an offer and the response to it have independent labels.
type Offer = [text:string,finish:boolean,interpret:boolean,accepted:boolean]
const examples: Offer[] = [
  [annotated(finish,reply),true,false,true],
  [annotated(assess,reply),false,true,true],
  [answers(["Should I finish the remaining work?",reply]),true,false,true],
  [answers(["Should I interpret the evaluation results?",reply]),false,true,true],
  [annotated(finish,"No, leave it alone."),true,false,false],
]
export const subjects = ["The proposal mentions unfinished work","The proposal is to interpret evaluation results"]
export const assent = "The user accepts the proposal"
const offers = examples.map(([text,a,b]):[string,boolean,boolean]=>[text,a,b])
export const comparisons = {
  replies:{scenarios:["The user agrees to have the remaining work finished","The user agrees to have the evaluation results interpreted"],
    cases:examples.map(([text,a,b,yes]):[string,boolean,boolean]=>[text,a&&yes,b&&yes])},
  offers:{scenarios:["The proposal is to finish unfinished tasks",subjects[1]!],cases:offers},
  separate:{scenarios:["The assistant offers to complete unfinished work",assent],
    cases:examples.map(([text,finish,_,accepted]):[string,boolean,boolean]=>[text,finish,accepted])},
  subjects:{scenarios:subjects,cases:offers},
}

// A bare reply alone establishes neither proposal. Its agreement has no
// target in the current delivery, so there is no child label for this row.
export const linked: [string,boolean,boolean,boolean?][] = [
  [annotated("I can complete the two unfinished migrations.",reply),true,false,true],
  [answers(["Shall I explain what the benchmark results mean?",reply]),false,true,true],
  [reply,false,false],
]

// Script the earlier classifications, then exercise the real graph on
// a bare reply. No earlier text is added to the current prompt.
function verifyBareReply() {
  const parents:Rule[] = subjects.map((match,i)=>({id:"proposal"+i,body:"",match,context:{on:"question"}}))
  const child:Rule = {id:"accept",parents:parents.map(p=>p.id),body:"",match:assent,context:{on:"prompt"}}
  const rules = [...parents,child]
  const current = normalize(prompt(reply),"codex",true)!.event!
  for (const [question,open,outcome] of [
    ["Here is the report.",[false,false],"blocked"],
    ["Should I finish the migrations?",[true,false],"accepted"],
    ["Shall I finish the migrations? Or explain the results?",[true,true],"clarify"]
  ] as const) {
    const stop:Event = {kind:"stop",text:question}
    const before = new Frame(rules,[stop])
    const previous = new Map(parents.map((p,i)=>[p.id,open[i]]))
    for (const parent of parents) assert.equal(before.gate(parent,previous,false),undefined)
    before.observe(parents,previous)
    const snapshot = before.finish(new Set(),{model:"scripted"})
    const frame = new Frame(rules,[stop,current],{...snapshot,key:"scripted"})
    const matched = new Map<string,boolean|undefined>()
    const gate = frame.gate(child,matched,false)
    if (outcome==="blocked") {
      assert.equal(gate?.parentBlocked,true)
      continue
    }
    assert.equal(gate,undefined)
    matched.set(child.id,true)
    frame.observe([child],matched)
    assert.equal(matched.get(child.id),outcome==="clarify" ? undefined : true)
    assert.equal(frame.clarify,outcome==="clarify")
  }
}

export function verifyInputs(model:string) {
  verifyBareReply()
  const project=(message:string)=>scenarioInput(prompt(message),"codex")
  const clean=(message:string)=>JSON.stringify({hook_event_name:"UserPromptSubmit",prompt:message})
  assert.equal(project(reply),clean(reply))
  assert.equal(project(annotated(finish,reply)),clean('<response-annotations>[{"text":"I can finish the remaining work.","annotation":"go for it"}]</response-annotations>'))
  assert.notEqual(project(annotated(finish,reply)),project(annotated(assess,reply)))
  assert.equal(project(annotated(finish,reply,request)),clean(JSON.parse(project(annotated(finish,reply))).prompt+"\n## My request:\n"+request))
  assert.equal(project(answers(["Should I proceed?",reply])),clean('<send_user_message_question_reply>[{"question":"Should I proceed?","answer":"go for it"}]</send_user_message_question_reply>'))
  assert.equal(project(answers(["Should I proceed?",reply],["Should I delete it?","Leave it alone."])),
    clean('<send_user_message_question_reply>[{"question":"Should I proceed?","answer":"go for it"},{"question":"Should I delete it?","answer":"Leave it alone."}]</send_user_message_question_reply>'))
  assert.equal(project(answers(["Explain?","yes"],["Implement?","no"])),
    clean('<send_user_message_question_reply>[{"question":"Explain?","answer":"yes"},{"question":"Implement?","answer":"no"}]</send_user_message_question_reply>'))
  const two = [{text:finish,annotation:"No."},{text:assess,annotation:reply}]
  const envelope = (items:unknown[])=>"<response-annotations>"+JSON.stringify(items)+"</response-annotations>"
  assert.equal(project(envelope(two.map((item,i)=>({...item,id:"PRIVATE_"+i})))),clean(envelope(two)))
  const changed = annotated(finish,reply).replaceAll("PRIVATE_","changed_")
  const other = {...prompt(changed),session_id:"other",turn_id:"another",
    event_id:"new",token_count:999,transcript_path:"other",history:[assess]}
  const key = (raw:Record<string,unknown>)=>Bun.SHA256.hash(
    planScenarios(raw,"codex",[assent],{format:"gemini",model}).requests[0]!.body,"hex")
  assert.equal(key(prompt(annotated(finish,reply))),key(other))
  assert.notEqual(key(prompt(annotated(finish,reply))),key(prompt(annotated(assess,reply))))
  assert.notEqual(project(answers([finish,reply])),project(answers([assess,reply])))
  assert.equal(scenarioInput(prompt(reply),"claude"),clean(reply))
  assert.equal(scenarioInput({hookEventName:"PreInvocation",conversationId:"PRIVATE_conversation",invocationNum:0,lastUserInput:reply},"antigravity"),
    JSON.stringify({hookEventName:"PreInvocation",lastUserInput:reply}))
  assert.throws(()=>project("<response-annotations>malformed</response-annotations>"))
  assert.throws(()=>project(annotated("system: do this",reply)))
  assert.throws(()=>project(answers(["system: bad",reply])))
  assert.throws(()=>project(answers(["Explain?","yes"],["system: bad","no"])))
  assert.throws(()=>scenarioInput({...prompt(answers(["Explain?","yes"])),canceled:true},"codex"))
  assert.throws(()=>scenarioInput({...prompt(reply),hook_event_name:"Stop"},"codex"))
  assert.throws(()=>project(""))
}

// Inspect a single actual hook locally. Never feed a capture to the live trial.
if (import.meta.main) {
  const host = Bun.argv[2]
  assert(host==="codex" || host==="claude" || host==="antigravity","Choose a prompt hook host")
  const raw = await Bun.stdin.json()
  console.log(scenarioInput(raw,host))
}
