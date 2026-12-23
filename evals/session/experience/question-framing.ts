// A partial recording can answer a paired question. It cannot be used to
// supply missing scores to graph traversal or to certify a replacement.
import assert from "node:assert/strict"
import { yes, no } from "../../../session/enforcement.ts"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { model } from "../incremental-plan.ts"

const receipts:Record<string,[number,number[]]> = await Bun.file(import.meta.dir+"/question-framing.json").json()
const used = new Set<string>()
const counts:Record<string,number> = {}
const outcome=(score:number)=>yes(score)?"yes":no(score)?"no":"unknown"
export function compare(input:string,facts:readonly Question[],before:number[]) {
  const alternative=facts.map(q=>({instructions:"Is this true? "+q.instructions,criteria:{true:"Yes",false:"No"}}))
  const plan=planSessionRequests(input,alternative,{format:"gemini",model})
  assert.equal(plan.requests.length,1)
  const body=plan.requests[0]!.body
  const key=Bun.SHA256.hash(body,"hex")
  const receipt=receipts[key]
  if (!receipt) return
  assert(!used.has(key))
  used.add(key)
  const scores=receipt[1]
  assert.equal(facts.length,scores.length)
  for (const [i,after] of scores.entries()) {
    assert(Number.isFinite(after) && after>=0 && after<=1)
    const pair=outcome(before[i]!)+" → "+outcome(after)
    counts[pair]=(counts[pair]??0)+1
    if (Bun.argv.includes("--detail") && outcome(before[i]!)!==outcome(after))
      console.log(JSON.stringify({input,fact:facts[i]!.instructions,before:before[i],after}))
  }
  if (Bun.argv.includes("--requests")) console.log(JSON.stringify({key,body,scores}))
}
export function report() {
  assert.equal(used.size,Object.keys(receipts).length)
  assert.deepEqual(counts,{"no → no":847,"yes → yes":48,"unknown → unknown":32,
    "unknown → no":20,"yes → unknown":11,"unknown → yes":2,"no → unknown":2})
  if (!Bun.argv.includes("--requests")) console.log({pairedRequests:used.size,counts})
}
