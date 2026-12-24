// A model score belongs to the evidence and ordered questions. History
// positions identify witnesses in the graph and stay out of those bytes.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../src/decision-model.ts"
import { batchKey, cachedBatch } from "../../session/batch.ts"
import { matches, type Match } from "../../session/engine.ts"
import { guardChecks } from "../../session/enforcement.ts"
import type { Event, Rule } from "../../session/types.ts"
import { traversal } from "../../timeline/traversal.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"

const text = "The user asks for a draft."
const gate: Rule = {...node("gate","","prompt"),when:{match:text}}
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
    assert(qs[0]!.instructions.includes("Does event 1 meet this condition?"))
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
const inputs:Event[] = []
const result = await guardChecks([earlier],prior,async (input,qs)=>{
  assert(!input.includes("host-1"))
  const evidence=JSON.parse(input.split("\n").at(-1)!)
  assert.equal(evidence.length,1)
  assert.equal(evidence[0].number,1)
  assert.equal(qs.length,1)
  assert(qs[0]!.instructions.includes("event 1 meet"))
  inputs.push(evidence[0].event)
  return [.99]
})
assert.deepEqual(inputs,[{kind:"request",tool:"Read",text:"Guide"},stop("Done.")])
assert.equal(result.get("gate")?.children?.[0]?.detail,"Event 2")
assert.equal(result.get("gate")?.result,"yes")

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
console.log("Verified local numbering, retained witnesses, parent uncertainty, exact reuse and all three encoders.")
