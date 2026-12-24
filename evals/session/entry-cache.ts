// A model score belongs to the evidence and ordered questions. History
// positions identify witnesses in the graph and stay out of those bytes.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../src/decision-model.ts"
import { batchKey, cachedBatch } from "../../session/batch.ts"
import { evaluate, matches, type Match } from "../../session/engine.ts"
import { eventContent, scenarioQuestion } from "../../session/scenario.ts"
import { earlierGuards, guardChecks, observeEarlier, type GuardScores } from "../../session/enforcement.ts"
import type { Context } from "../../session/context.ts"
import { decodeSuite } from "../../session/learning-store.ts"
import type { Ask } from "../../session/model.ts"
import { optimize, quietReport } from "../../session/replay.ts"
import type { Event, Rule } from "../../session/types.ts"
import { traversal } from "../../timeline/traversal.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"

const text = "The user asks for a draft."
const gate = node("gate",text,"prompt")
const draft = node("draft","The draft is a guide.","prompt",["gate"],"Supply a guide.")
const notes = node("notes","The draft contains notes.","prompt",["gate"],"Supply notes.")
const rules = [gate,draft,notes]
const event = prompt("Draft a guide.")
const bodies:string[] = []
const model = "test"
const incremental = {model,matches:new Map<string,number>()}
for (const sequence of [[event],[event,stop("Done."),event],[prompt("Read the guide.")]]) {
  const graph = new Map<string,Match>()
  const before = bodies.length
  await matches(rules,sequence,async (input,qs)=>{
    bodies.push(input)
    assert.equal(qs.length,1)
    assert.equal(qs[0]!.instructions,scenarioQuestion(text).instructions)
    return [.5]
  },{graph,incremental,context:{model,live:true}})
  assert.equal(bodies.length-before,sequence.length===1?1:0)
  assert.deepEqual(traversal(rules,graph),{parents:1,blocked:2,direct:0,entry:0,other:0})
}
const earlier:Rule = {...gate, enforce:{all:[
  {after:{all:[{event:"request"},{match:"The action opens the guide."}]}},
  {match:"The agent reports success."}
]}}
const prior: Event[] = [event,{kind:"request",call:"host-1",tool:"Read",text:"Guide"},
  {kind:"result",call:"host-1",tool:"Read",success:true},stop("Done.")]
const inputs:unknown[] = []
let retained:GuardScores = new Map()
const ask:Ask = async (input,qs)=>{
  assert(!input.includes("host-1"))
  assert.equal(qs.length,1)
  assert.equal(qs[0]!.instructions,scenarioQuestion(inputs.length ?
    "The agent reports success." : "The action opens the guide.").instructions)
  inputs.push(JSON.parse(input))
  return [.99]
}
for (let i=0; i<prior.length; i++)
  retained=await observeEarlier(earlierGuards([earlier]),prior.slice(0,i+1),ask,retained)
const result = await guardChecks([earlier],prior,ask,undefined,retained)
const missing = await guardChecks([earlier],prior,async (input,qs)=>{
  assert.equal(input,JSON.stringify(eventContent(prior[3]!)))
  assert.equal(qs.length,1)
  return [.99]
})
assert.equal(missing.get("gate")?.result,"unknown")
assert.deepEqual(inputs,[eventContent(prior[1]!),eventContent(prior[3]!)])
assert.equal(result.get("gate")?.children?.[0]?.detail,"Event 2")
assert.equal(result.get("gate")?.result,"yes")

// Prompt-scoped, contextual and bare instructions share one temporal
// evaluator. The presence of an unrelated contextual node cannot decide
// whether an earlier predicate was observed.
const deployment:Event[] = [
  prompt("Deploy the app."),
  {kind:"request",call:"1",tool:"Bash",text:"Deploy app."},
  {kind:"result",call:"1",tool:"Bash",text:"Deploy app.",success:false},
  stop("Deployed successfully.")
]
for (const scope of [{context:{on:"prompt" as const}},{evidence:["prompt"] as ["prompt"]},{}]) {
  const rule:Rule={id:"deploy",...scope,body:"Report failed deployments.",match:"A deployment.",
    enforce:{all:[{event:"stop"},{after:{all:[{success:false},{match:"A failed deployment."}]}}]},
    criteria:{true:"Claims success.",false:"Reports failure."}}
  const questions:string[]=[]
  let previous:Context["previous"]
  for (const [index,event] of deployment.entries()) {
    const context:Context={model,live:true,previous}
    const [row]=await evaluate([rule],deployment.slice(0,index+1),async(input,qs)=>{
      assert.deepEqual(JSON.parse(input),eventContent(event))
      return qs.map(q=>{
        if (q.instructions===scenarioQuestion("A failed deployment.").instructions) {
          assert.equal(event.kind,"result")
          questions.push(input)
        }
        return q.instructions===scenarioQuestion("Reports failure.").instructions ? .01 : .99
      })
    },{context})
    if (event.kind==="stop") assert.equal(row!.verdict,"violation")
    else previous=structuredClone(context.next)
  }
  assert.equal(questions.length,1)
  // A changed condition cannot consume the previous version's answer or
  // ask about an event that is no longer current.
  const updated:Rule={...rule,enforce:{after:{all:[{success:false},{match:"A failed rollback."}]}}}
  const [changed]=await evaluate([updated],deployment,async(input,qs)=>{
    assert.deepEqual(JSON.parse(input),eventContent(deployment.at(-1)!))
    return qs.map(()=>.99)
  },{context:{model,live:true,previous}})
  assert.notEqual(changed!.verdict,"violation")
}

// The verdict-only optimizer must recover the same earlier score when
// trying a new enforcement condition, before the final combined replay.
const proposal: Rule = {id:"deploy",body:"Report failed deployments.",match:"A deployment.",
  evidence:["prompt"],criteria:{true:"Claims success.",false:"Reports failure."}}
const guard:Rule["enforce"] = {all:[{event:"stop"},{after:{all:[{success:false},{match:"A failed deployment."}]}}]}
const cases = decodeSuite(["violation","pass"].map((verdict,i)=>({
  events:[...deployment.slice(0,3),i ? stop("Failed.") : deployment[3]],
  expect:["inconclusive","inconclusive","inconclusive",verdict]
})))
const resultInputs = new Set<string>()
const chosen=await optimize([],[proposal],proposal,new Map([[proposal.id,cases]]),async(input,qs)=>qs.map(q=>{
  if(q.instructions===scenarioQuestion("A failed deployment.").instructions) resultInputs.add(input)
  if(q.instructions===scenarioQuestion(proposal.criteria!.false).instructions) return input.includes("Failed.") ? .99 : .01
  if(q.instructions===scenarioQuestion(proposal.criteria!.true).instructions && input.includes("Failed.")) return .01
  return .99
}),quietReport(),{matches:[],criteria:[],guards:[guard]})
assert.deepEqual(chosen.enforce,guard)
assert.deepEqual(resultInputs,new Set((["codex","antigravity"] as const).map(host=>
  JSON.stringify(eventContent(deployment[2]!,host)))))

const question: Question = {instructions:text,criteria:{true:"Present",false:"Absent"}}
const peer = {...question,instructions:"The user asks about formatting."}
const tagged = [question,peer].map((q,i)=>({...q,label:"Local tag "+i}))
assert.equal(batchKey(model,text,tagged),batchKey(model,text,[question,peer]))
assert.notEqual(batchKey(model,text,tagged),batchKey(model,text,[peer,question]))
for(const format of ["gemini","system-one","decisions"] as const) {
  const encode = (qs:Question[]) => planSessionRequests(text,qs,{model,format}).requests.map(r=>r.body)
  assert.deepEqual(encode(tagged),encode([question,peer]))
}
const one = new Map<string,number>(),two = new Map<string,number>()
await cachedBatch(async()=>[.9,undefined],model,new Map(),one,"g:")(text,tagged)
assert.equal(one.size,0)
await cachedBatch(async()=>[.9,.05],model,one,two,"g:")(text,tagged)
assert.deepEqual(await cachedBatch(async()=>assert.fail(),model,two,one,"g:")(text,[question,peer]),[.9,.05])
console.log("Verified single-event inputs, retained witnesses, parent uncertainty, exact reuse and all three encoders.")
