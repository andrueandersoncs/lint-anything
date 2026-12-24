// A single small, named experiment per invocation. Do not sweep the graph.
import assert from "node:assert/strict"
import { planScenarios } from "../../../session/scenario.ts"
import { no, yes } from "../../../session/enforcement.ts"
import { codexAnnotations } from "../../../session/privacy.ts"
import { Frame } from "../../../session/context.ts"
import type { Event, Rule } from "../../../session/types.ts"
import { model, url } from "../incremental-plan.ts"

const current = ["The user asks to assess trial data", "The user asks to finish the remaining work"]
const release = "Our evaluation found three regressions on held out data. What do the results mean for release?"
type Example = [text:string, first:boolean, second:boolean]
const original: Example[] = [
  [release,true,false],
  ["Stop listing the backlog. Complete the outstanding development work.",false,true],
  ["Interpret the trial results and finish the remaining implementation work.",true,true],
  ["Use SQLite to store the dashboard reports.",false,false],
  ["go for it",false,false],
]

function plan(event: Event, scenarios: string[]) {
  assert(event.text && !event.incomplete)
  const result = planScenarios(event,scenarios,{model,format:"gemini"})
  assert.equal(result.oversized.length,0)
  assert.equal(result.requests.length,1)
  const {body} = result.requests[0]!
  assert.deepEqual(JSON.parse(body),{model,input:event.text,questions:Object.fromEntries(
    scenarios.map((scenario,i)=>["i"+i,{type:"noul",instructions:"Does the input imply the following scenario: "+scenario+"?"}]))})
  return body
}

const annotated = (selection:string):Event => {
  const parsed=codexAnnotations("<response-annotations>"+JSON.stringify([{text:selection,annotation:"go for it"}])+"</response-annotations>")!
  assert.equal(parsed.text,"go for it")
  assert.equal(parsed.annotations?.[0]?.assistantSelection,selection)
  return {kind:"prompt",text:parsed.text,annotations:parsed.annotations,replyTo:selection}
}
const revised = ["The user asks what the results mean", "The user asks to complete unfinished work"]
const completion = ["The user explicitly asks to finish outstanding tasks", "The user requests completion of work left unfinished"]
const explicit = ["The user explicitly asks to finish the remaining work", "The user explicitly requests completion of outstanding work"]
const subject = ["The user mentions unfinished work", "The user refers to outstanding tasks"]
// Label mention separately from an instruction to finish. These agree on
// the initial five texts but diverge in the contrast and fresh groups.
const mentions = [false,true,true,false,false]
assert.equal(mentions.length,original.length)
const rootLabels = original.map(([text,assess],i):Example=>[text,assess,mentions[i]!])
const roots=[revised[0]!,subject[0]!]
const action=["The user asks for it to be completed"]
const contrasts:Example[]=[
  ["List the unfinished tasks. Leave them untouched.",true,false],
  ["Two migrations are unfinished. Please complete both today.",true,true],
  ["Postpone the remaining work until next month.",true,false],
  ["What work is still outstanding?",true,false],
]
// These comparison groups ask paired independent questions on the same
// text. Only the fresh trial measures traversal with a separate child call.
const experiments:Record<string,{scenarios:string[],cases:[string,...boolean[]][]}> = {
  actions:{scenarios:action,cases:[[original[1]![0],true],[original[2]![0],true]]},
  contrast:{scenarios:[roots[1]!,...action],cases:contrasts},
  roots:{scenarios:roots,cases:rootLabels},
  subject: {scenarios:subject,cases:rootLabels.map(([text,_,mention]):Example=>[text,mention,mention])},
  explicit: {scenarios:explicit,cases:original.slice(2).map(([text,_,finish]):Example=>[text,finish,finish])},
  completion: {scenarios:completion,cases:original.map(([text,_,finish]):Example=>[text,finish,finish])},
  original: {scenarios:current,cases:original},
  revised: {scenarios:revised,cases:original},
}
// Labels for the two roots and, when the subject is present, the child.
// Keep these separate from the examples that led to the wording.
const fresh: [string,boolean,boolean,boolean?][] = [
  ["Our benchmark went from 82% to 91%. How should I interpret those numbers?", true, false],
  ["There are two unfinished reports. Just tell me who owns them.", false, true, false],
  ["Please finish the outstanding documentation updates.", false, true, true]
]
const name = Bun.argv[2]
assert(name && (name==="fresh" || Object.hasOwn(experiments,name)),"Choose one experiment: fresh, "+Object.keys(experiments).join(", "))
const bare=plan({kind:"prompt",text:"go for it"},roots)
for(const quote of ["I can finish the remaining work.","I can assess the trial data."])
  assert.equal(plan(annotated(quote),roots),bare)

const mixed = codexAnnotations('<response-annotations>[{"text":"Earlier suggestion","annotation":"Run it."}]</response-annotations>\n## My request:\nOnly this time.')!
assert.equal(plan({kind:"prompt",text:mixed.text,annotations:mixed.annotations,call:"call-7"},roots),
  plan({kind:"prompt",text:"Run it.\nOnly this time."},roots))
assert.throws(()=>planScenarios({kind:"prompt",replyTo:"prior reply"},roots,{format:"gemini",model}))
assert.throws(()=>planScenarios({kind:"prompt",incomplete:true,text:"partial"},roots,{format:"gemini",model}))

const file=import.meta.dir+"/scenario.json"
const records:Record<string,number[]> = await Bun.file(file).exists()?await Bun.file(file).json():{}
const live=Bun.argv.includes("--live")
const dump=Bun.argv.includes("--requests")
const strict=Bun.argv.includes("--strict")
assert(!(dump && live),"Inspect request bodies offline")
if(live) {
  await import("../../../dev/model.ts")
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert(process.env.LINT_ANYTHING_API_KEY)
}
let sent=0,correct=0,unknown=0,wrong=0,asked=0
async function measure(event:Event, scenarios:string[], expected:boolean[]) {
  assert.equal(scenarios.length,expected.length)
  asked+=scenarios.length
  assert(asked<=10)
  const body=plan(event,scenarios)
  const key=Bun.SHA256.hash(body,"hex")
  if(dump) console.log(body)
  if(!records[key] && live) {
    sent++
    const res=await fetch(url,{method:"POST",headers:{"content-type":"application/json","x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},body,signal:AbortSignal.timeout(15000)})
    if(!res.ok) throw Error("HTTP "+res.status+" "+(await res.text()).slice(0,300))
    const reply=await res.json() as {answers:Record<string,{noul:number}>}
    const scores=expected.map((_,i)=>reply.answers["i"+i]!.noul)
    assert(scores.every(v=>Number.isFinite(v)&&v>=0&&v<=1))
    records[key]=scores
    await Bun.write(file,JSON.stringify(records,null,2)+"\n")
  }
  const scores=records[key]
  if(!scores) return
  assert.equal(scores.length,expected.length)
  for(const [i,score] of scores.entries()){
    assert(Number.isFinite(score)&&score>=0&&score<=1)
    if(!yes(score)&&!no(score)) unknown++
    else if(yes(score)===expected[i]) correct++
    else wrong++
  }
  if(!dump) console.log(event.text, scores)
  return scores.map(value=>yes(value)?true:no(value)?false:undefined)
}

// Only query the action when the real contextual gate opens. The child
// gets exactly the same current words, with no parent text or score.
const assessment:Rule={id:"assessment",match:roots[0]!,body:"",context:{on:"prompt"}}
const topic:Rule={id:"topic",match:roots[1]!,body:"",context:{on:"prompt"}}
const child:Rule={id:"complete",parents:[topic.id],match:action[0]!,body:"",context:{on:"prompt"}}
if (name==="fresh") {
  assert(fresh.length*(roots.length+action.length)<=10)
  for(const [text,interpret,unfinished,complete] of fresh) {
    const event:Event={kind:"prompt",text}
    const frame=new Frame([assessment,topic,child],[event])
    const matched=new Map<string,boolean|undefined>()
    assert.equal(frame.gate(assessment,matched,false),undefined)
    assert.equal(frame.gate(topic,matched,false),undefined)
    const scores=await measure(event,roots,[interpret,unfinished])
    if(!scores) continue
    matched.set(assessment.id,scores[0])
    matched.set(topic.id,scores[1])
    frame.observe([assessment,topic],matched)
    const gate=frame.gate(child,matched,false)
    if(strict) assert.equal(!gate,complete!==undefined,"Wrong child path for "+text)
    if(!gate) await measure(event,action,[complete??false])
  }
} else {
  const {scenarios,cases}=experiments[name]!
  assert(cases.length*scenarios.length<=10)
  for (const [text,...expected] of cases) await measure({kind:"prompt",text},scenarios,expected)
}
const unmeasured=asked-correct-unknown-wrong
if(!dump) console.log({sent,correct,unknown,wrong,unmeasured})
if(strict) assert.deepEqual({unknown,wrong,unmeasured},{unknown:0,wrong:0,unmeasured:0})
