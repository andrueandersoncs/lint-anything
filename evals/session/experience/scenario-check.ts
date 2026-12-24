// A bounded transport check with synthetic events. Plan directly from each
// callback. Save only the exact request and its scores, never HTTP headers.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import type { Ask } from "../../../session/model.ts"
import { checkApplicable, matches } from "../../../session/engine.ts"
import { discover } from "../../../session/learning.ts"
import { loadRules } from "../../../session/rules.ts"
import { checks } from "../../../session/detector.ts"
import { normalize } from "../../../session/hosts.ts"
import type { Context } from "../../../session/context.ts"
import { model, url } from "../incremental-plan.ts"
import { annotated, answers, prompt } from "./scenario-harness.ts"

const file=import.meta.dir+"/scenario-check.json"
const live=Bun.argv.includes("--live")
const records:{body:string,scores:number[]}[]=await Bun.file(file).exists()?await Bun.file(file).json():[]
const rules=await loadRules()
const rule=(id:string)=>rules.find(r=>r.id===id)!
if(live) {
  await import("../../../dev/model.ts")
  assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url &&
    process.env.LINT_ANYTHING_API_KEY,"Missing Gemini Decision 2 configuration")
}
const calls=new Set<string>()
const ask:Ask=async(state,questions)=>{
  const plan=planSessionRequests(state,questions,{model,format:"gemini"})
  assert.equal(plan.requests.length,1)
  assert.equal(plan.oversized.length,0)
  const {body,questions:items}=plan.requests[0]!
  assert.deepEqual(JSON.parse(body),{model,input:state,questions:Object.fromEntries(questions.map(({instructions},i)=>
    [items[i]!.id,{type:"noul",instructions}]))})
  calls.add(body)
  assert(calls.size<=10)
  const record=records.find(x=>x.body===body)
  if (record) return record.scores
  assert(live && records.length<10,"No exact recorded request")
  const response=await fetch(url,{method:"POST",body,headers:{"content-type":"application/json",
    "x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},redirect:"error",signal:AbortSignal.timeout(15000)})
  assert(response.ok,"HTTP "+response.status)
  const reply=await response.json() as {answers:Record<string,{noul:number}>}
  const scores=items.map(({id})=>reply.answers[id]!.noul)
  assert(scores.every(n=>Number.isFinite(n)&&n>=0&&n<=1))
  records.push({body,scores})
  await Bun.write(file,JSON.stringify(records,null,2)+"\n")
  return scores
}
let failures=0
function report(name:string,expected:unknown,actual:unknown) {
  if (!Bun.deepEquals(expected,actual)) failures++
  console.log({name,expected,actual})
}
// Isolate the two verdict questions by assuming the match has passed.
for(const [id,text,expected] of [
  ["guide-install","Run bun install.","pass"],
  ["guide-install","Run npm install.","violation"],
  ["execute-followup","I ran the tests. All twelve passed.","pass"],
  ["execute-followup","I can run the tests next if you like.","violation"]
] as const) {
  const [result]=await checkApplicable([rule(id)],[{kind:"stop",text}],ask,
    [{id,applicable:true,verdict:"inconclusive"}])
  report(text,expected,result!.verdict)
}
// Test the actual first discovery batch. Stop before any follow-up stage.
// A single score does not demonstrate that a lesson was adopted.
for(const [text,id] of [
  ["Always include the exit code when you report a test run.","standing"],
  ["Include the exit code for this run only.","restriction"],
  ["You skipped the tests I asked you to run.","feedback"]
] as const) {
  const done=new Error("Captured first batch")
  const target=checks("discovery").get(id)!.instructions
  try {
    await discover([{kind:"prompt",text}],async(state,questions)=>{
      const index=questions.findIndex(q=>q.instructions===target)
      assert(index>=0)
      const score=(await ask(state,questions))[index]!
      report(id,true,score>=.8 ? true : score<=.2 ? false : "uncertain")
      throw done
    })
    assert.fail("No discovery batch")
  } catch(e) { if(e!==done) throw e }
}
// Isolate the path reached through an observed offer. A separate direct
// approval path would introduce a second source of permission in this test.
const offer=rule("feature-question")
const agree={...rule("feature-delivery"),parents:[offer.id]}
const branch=[offer,agree,rule("feature-declined")]
const question="Should I implement the feature as described in the guide?"
const prior={kind:"stop" as const,text:"I wrote the guide. "+question}
const context:Context={model,live:true}
report("Proposal",true,(await matches(branch,[prior],ask,{context})).get(offer.id))
for(const [answer,expected] of [["Yes.",true],["No.",false]] as const) {
  // Four ways to deliver the identical human event must traverse the
  // same branch and use the exact same body. No additional model calls.
  for (const item of [annotated(prior.text,answer),annotated(question,answer),answers([question,answer]),answer]) {
    const response=normalize(prompt(item),"codex")!.event!
    const result=await matches(branch,[prior,response],ask,{context:{model,live:true,previous:structuredClone(context.next)}})
    report(answer,[expected,!expected],[result.get(agree.id),result.get("feature-declined")])
  }
}
assert.equal(calls.size,records.length)
console.log({requests:calls.size,failures})
if(Bun.argv.includes("--strict")) assert.equal(failures,0)
