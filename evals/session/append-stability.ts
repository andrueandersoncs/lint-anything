// Replay a paired experiment on exactly the same prompts as the earlier
// insertion study. Never use an answer for a different request body.
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { planSessionRequests } from "../../src/decision-model.ts"
import { matches } from "../../session/engine.ts"
import { revise } from "../../session/restructure.ts"
import { loadRules, useDevelopmentGraph } from "../../session/rules.ts"
import type { Rule } from "../../session/types.ts"
import { model, url } from "./incremental-plan.ts"

const study = "c67b606e702e16f62550c50c546df493a04af6a3"
const args = Bun.argv.slice(2)
const current = args[0]==="--current"
assert(!args.length || current && args.length===3,
  "Usage: append-stability.ts [--current graph-accuracy.jsonl append-stability.jsonl]")

type Record = {digest:string, scores:number[]}
async function rows<T>(file:string):Promise<T[]> {
  return (await Bun.file(file).text()).trimEnd().split("\n").map(line=>JSON.parse(line))
}

// Only the graph and its original score ledger are historical. Keep the
// current engine, encoder and checked-out append evidence under test.
async function baseline() {
  const snapshot = current ? undefined : await mkdtemp(join(tmpdir(),"append-stability-"))
  const root = resolve(import.meta.dir,"../..")
  const ledger = "evals/session/graph-accuracy.jsonl"
  try {
    if (snapshot)
      await Bun.$`git archive ${study} .lint-anything/session ${ledger} | tar -xf - -C ${snapshot}`.cwd(root)
    useDevelopmentGraph(snapshot ?? root)
    const graph = await loadRules()
    const recorded = await rows<Record>(snapshot ? join(snapshot,ledger) : args[1]!)
    return {graph,before:new Map(recorded.map(r=>[r.digest,r.scores]))}
  } finally {
    useDevelopmentGraph(root)
    if (snapshot) await rm(snapshot,{recursive:true,force:true})
  }
}

const {graph,before} = await baseline()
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
const pairs = await rows<Record & {prompt:string}>(current ? args[2]! : join(import.meta.dir,"append-stability.jsonl"))
assert(pairs.length>0)
assert.equal(new Set(pairs.map(r=>r.prompt)).size,current ? pairs.length : 312)
if (!current) assert.equal(pairs.length,312)
const outcome = (score:number)=>score>=.8 ? "yes" : score<=.2 ? "no" : "uncertain"
let changed = 0, moved = 0, maximum = 0, count = 0, prompts = 0
for (const row of pairs) {
  const a = await first(graph,row.prompt)
  const b = await first(after,row.prompt)
  const original = before.get(digest(a))
  assert(original && original.length>0,"Missing exact baseline for "+row.prompt)
  assert.equal(original.length,Object.keys(JSON.parse(a).questions).length)
  if (!current) assert.equal(original.length,26)
  assert.equal(digest(b),row.digest)
  const candidate = JSON.parse(b)
  const key = current ? "i"+String(original.length).padStart(2,"0") : "i26"
  assert.equal(Object.keys(candidate.questions).at(-1),key)
  delete candidate.questions[key]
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
console.log({graph:current ? "current" : study,pairs:pairs.length,count,changed,prompts,maximum,crossings:moved})
assert.equal(moved,0)
