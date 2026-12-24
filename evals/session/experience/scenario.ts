// A single small, named experiment per invocation. Do not sweep the graph.
import assert from "node:assert/strict"
import { planScenarios, scenarioQuestions } from "../../../session/scenario.ts"
import { no, yes } from "../../../session/enforcement.ts"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { assent, comparisons, linked, prompt, subjects, verifyInputs } from "./scenario-harness.ts"
import { normalize } from "../../../session/hosts.ts"
import { Frame } from "../../../session/context.ts"
import type { Rule } from "../../../session/types.ts"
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

function plan(text: string, scenarios: string[]) {
  const target = {model,format:"gemini"} as const
  const result = historical ? planSessionRequests(text,scenarioQuestions(scenarios),target)
    : planScenarios(prompt(text),"codex",scenarios,target)
  assert.equal(result.oversized.length,0)
  assert.equal(result.requests.length,1)
  const {body} = result.requests[0]!
  const {input}=JSON.parse(body)
  assert.equal(typeof input,"string")
  if(historical) assert.equal(input,text)
  else {
    assert(!input.includes("PRIVATE_"))
    assert.deepEqual(Object.keys(JSON.parse(input)),["hook_event_name","prompt"])
  }
  assert.deepEqual(JSON.parse(body),{model,input,questions:Object.fromEntries(
    scenarios.map((scenario,i)=>["i"+i,{type:"noul",instructions:"Does the input imply the following scenario: "+scenario+"?"}]))})
  return body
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
// text. The fresh and linked trials use the actual contextual gate.
const experiments:Record<string,{scenarios:string[],cases:[string,...boolean[]][]}> = {
  ...comparisons,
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
const expanded = name==="expanded" ? await import("./scenario-expanded.ts") : undefined
assert(name && (expanded || name==="fresh" || name==="linked" || Object.hasOwn(experiments,name)),"Choose one experiment: fresh, linked, expanded, "+Object.keys(experiments).join(", "))
verifyInputs(model)
const historical=Bun.argv.includes("--text")
assert(!historical || (!expanded && name!=="linked" && !Object.hasOwn(comparisons,name)),"Linked replies require the current harness format")
const file=import.meta.dir+(historical?"/scenario.json":expanded?"/scenario-expanded.json":"/scenario-harness.json")
const records:Record<string,number[]> = await Bun.file(file).exists()?await Bun.file(file).json():{}
const live=Bun.argv.includes("--live")
const dump=Bun.argv.includes("--requests")
const strict=Bun.argv.includes("--strict")
assert(!live || !(dump || historical),"Inspect request bodies and historical scores offline")
const keys = new Set<string>()
if (expanded) {
  // Preflight every possible request before making any calls. No earlier
  // development body or duplicate response can count as a new test.
  const previous = await Bun.file(import.meta.dir+"/scenario-harness.json").json()
  for (const [text] of expanded.offers) for (const questions of [subjects,[assent]])
    keys.add(Bun.SHA256.hash(plan(text,questions),"hex"))
  for (const text of expanded.controls) keys.add(Bun.SHA256.hash(plan(text,subjects),"hex"))
  assert.equal(keys.size,2*expanded.offers.length+expanded.controls.length)
  for(const key of keys) assert(!Object.hasOwn(previous,key))
  for(const key of Object.keys(records)) assert(keys.has(key),"Unrecognized expansion record")
  keys.clear()
}
if(live) {
  await import("../../../dev/model.ts")
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert(process.env.LINT_ANYTHING_API_KEY)
}
let sent=0,correct=0,unknown=0,wrong=0,asked=0,pathErrors=0
async function measure(text:string, scenarios:string[], expected:(boolean|undefined)[]) {
  assert.equal(scenarios.length,expected.length)
  asked+=scenarios.length
  if(!expanded) assert(asked<=10)
  const body=plan(text,scenarios)
  const key=Bun.SHA256.hash(body,"hex")
  if(expanded) {
    assert(keys.size<expanded.limit && !keys.has(key))
    keys.add(key)
  }
  if(dump) console.log(body)
  if(!records[key] && live) {
    if(expanded) assert(Object.keys(records).length<expanded.limit)
    sent++
    const res=await fetch(url,{method:"POST",headers:{"content-type":"application/json","x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},body,redirect:"error",signal:AbortSignal.timeout(15000)})
    if(!res.ok) throw Error("HTTP "+res.status+" "+(await res.text()).slice(0,300))
    const reply=await res.json() as {answers:Record<string,{noul:number}>}
    const scores=scenarios.map((_,i)=>reply.answers["i"+i]!.noul)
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
  if(!dump) console.log(JSON.parse(body).input, scores)
  return scores.map(value=>yes(value)?true:no(value)?false:undefined)
}

// Only query the action when the real contextual gate opens. The child
// gets exactly the same current words, with no parent text or score.
if (expanded || name==="fresh" || name==="linked") {
  const paired=name==="linked" || !!expanded
  const parents=paired?subjects:roots
  const childQuestion=paired?[assent]:action
  const cases=expanded ? expanded.offers : paired?linked:fresh
  const first:Rule={id:"first",match:parents[0]!,body:"",context:{on:"prompt"}}
  const second:Rule={id:"second",match:parents[1]!,body:"",context:{on:"prompt"}}
  const child:Rule={id:"child",parents:paired?[first.id,second.id]:[second.id],match:childQuestion[0]!,body:"",context:{on:"prompt"}}
  if(!expanded) assert(cases.length*(parents.length+childQuestion.length)<=10)
  for(const [text,a,b,childExpected] of cases) {
    const event=normalize(prompt(text),"codex",true)!.event!
    const frame=new Frame([first,second,child],[event])
    const matched=new Map<string,boolean|undefined>()
    assert.equal(frame.gate(first,matched,false),undefined)
    assert.equal(frame.gate(second,matched,false),undefined)
    const scores=await measure(text,parents,[a,b])
    if(expanded) assert(scores,"Missing parent recording. Run expanded --live to collect it.")
    if(!scores) continue
    matched.set(first.id,scores[0])
    matched.set(second.id,scores[1])
    frame.observe([first,second],matched)
    const gate=frame.gate(child,matched,false)
    if(!gate) await measure(text,childQuestion,[childExpected])
    if(!gate !== (childExpected!==undefined)) pathErrors++
  }
  if(expanded) {
    const remaining=expanded.limit-keys.size
    for(const text of expanded.controls.slice(0,remaining)) await measure(text,subjects,[false,false])
    assert.equal(keys.size,expanded.limit)
    assert.equal(Object.keys(records).length,expanded.limit)
  }
} else {
  const {scenarios,cases}=experiments[name]!
  assert(cases.length*scenarios.length<=10)
  for (const [text,...expected] of cases) await measure(text,scenarios,expected)
}
const unmeasured=asked-correct-unknown-wrong
if(!dump) console.log({sent,correct,unknown,wrong,unmeasured,pathErrors})
if(strict) assert.deepEqual({unknown,wrong,unmeasured,pathErrors},{unknown:0,wrong:0,unmeasured:0,pathErrors:0})
