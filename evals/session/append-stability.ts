// Replay a paired experiment on exactly the same prompts as the earlier
// insertion study. Never use an answer for a different request body.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../src/decision-model.ts"
import { matches } from "../../session/engine.ts"
import { revise } from "../../session/restructure.ts"
import { loadRules } from "../../session/rules.ts"
import type { Rule } from "../../session/types.ts"
import { model, url } from "./incremental-plan.ts"

const graph = await loadRules()
const {after} = revise(graph,[{
  id:"aaa-alternatives",match:"The request calls for alternative approaches.",context:{on:"prompt"},body:""
}])
const digest = (body:string)=>Bun.SHA256.hash(JSON.stringify([url,body]),"hex")
async function first(rules:Rule[],text:string) {
  let body = ""
  const done = new Error("Captured the first request")
  try {
    await matches(rules,[{kind:"prompt",text}],async (state,questions)=>{
      const plan = planSessionRequests(state,questions,{model,format:"gemini"})
      assert.equal(plan.requests.length,1)
      assert.equal(plan.oversized.length,0)
      body = plan.requests[0]!.body
      throw done
    })
  } catch (error) { if (error !== done) throw error }
  assert(body)
  return body
}
type Record = {digest:string, scores:number[]}
async function rows<T>(file:string):Promise<T[]> {
  return (await Bun.file(import.meta.dir+"/"+file+".jsonl").text()).trimEnd().split("\n").map(line=>JSON.parse(line))
}
const before = new Map((await rows<Record>("graph-accuracy")).map(r=>[r.digest,r.scores]))
const pairs = await rows<Record & {prompt:string}>("append-stability")
assert.equal(new Set(pairs.map(r=>r.prompt)).size,312)
assert.equal(pairs.length,312)
const outcome = (score:number)=>score>=.8 ? "yes" : score<=.2 ? "no" : "uncertain"
let changed = 0, moved = 0, maximum = 0, count = 0, prompts = 0
for (const row of pairs) {
  const a = await first(graph,row.prompt)
  const b = await first(after,row.prompt)
  const original = before.get(digest(a))
  assert(original && original.length===26)
  assert.equal(digest(b),row.digest)
  const candidate = JSON.parse(b)
  assert.equal(Object.keys(candidate.questions).at(-1),"i26")
  delete candidate.questions.i26
  assert.equal(JSON.stringify(candidate),a)
  assert.equal(row.scores.length,original.length+1)
  let difference = false
  for (const [index,score] of original.entries()) {
    const next = row.scores[index]!
    assert(next>=0 && next<=1)
    count++
    if (score!==next) { changed++; difference=true }
    if (outcome(score)!==outcome(next)) moved++
    maximum=Math.max(maximum,Math.abs(score-next))
  }
  if (difference) prompts++
}
console.log({pairs:pairs.length,count,changed,prompts,maximum,crossings:moved})
assert.equal(moved,0)
