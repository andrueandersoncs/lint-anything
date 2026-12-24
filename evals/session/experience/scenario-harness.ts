import assert from "node:assert/strict"
import { Frame } from "../../../session/context.ts"
import { normalize } from "../../../session/hosts.ts"
import { localInput } from "../../../session/scenario.ts"
import { usableContext } from "../../../session/privacy.ts"
import type { Event, Rule, Host } from "../../../session/types.ts"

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

export const finish="I can finish the remaining work."
export const assess="I can interpret the evaluation results."
export const reply="go for it"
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
export function verifyBareReply() {
  const parents:Rule[] = subjects.map((match,i)=>({id:"proposal"+i,body:"",match,context:{on:"question"}}))
  const child:Rule = {id:"accept",parents:parents.map(p=>p.id),body:"",match:assent,context:{on:"prompt"}}
  const rules = [...parents,child]
  const current = normalize(prompt(reply),"codex")!.event!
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

export function scenarioInput(raw:Record<string,unknown>,host:Host) {
  const event=normalize(raw,host)?.event
  if (!event?.text || !usableContext(event)) throw Error("Missing current speaker event")
  return localInput(event,host)
}

// Local inspection always uses the current event projection, even when older
// experiments import these synthetic fixtures for offline replay.
if (import.meta.main) {
  const host = Bun.argv[2]
  assert(host==="codex" || host==="claude" || host==="antigravity","Choose a hook host")
  const raw = await Bun.stdin.json()
  console.log(scenarioInput(raw,host))
}
