// Run from the project root. The recordings belong to this complete graph,
// including development rules. This is an offline replay of Gemini scores.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { matches, type Match } from "../../../session/engine.ts"
import { reviewEvidence, type Ask } from "../../../session/model.ts"
import { savedSuites } from "../../../session/pattern-audit.ts"
import { baselineFor, defects, expectations, prefixes } from "../../../session/replay.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import { traversal } from "../../../timeline/traversal.ts"
import { model, url } from "../incremental-plan.ts"

const target = {model, format:"gemini"} as const
const receipts: Record<string,[number,number[]]> =
  await Bun.file(import.meta.dir+"/graph-batches.json").json()
const seen = new Set<string>()
let tokens = 0, questions = 0
const answer: Ask = async (input,qs)=>{
  const plan = planSessionRequests(input,qs,target)
  assert.equal(plan.oversized.length,0)
  assert.equal(plan.requests.length,1)
  const key = Bun.SHA256.hash(plan.requests[0]!.body,"hex")
  const receipt = receipts[key]
  assert(receipt,"No exact provider recording for "+key)
  const [usage,scores] = receipt
  assert.equal(scores.length,qs.length)
  assert(scores.every(s=>Number.isFinite(s) && s>=0 && s<=1))
  if (!seen.has(key)) {
    seen.add(key)
    tokens+=usage
    questions+=qs.length
  }
  return scores
}
answer.model = target
const rules = await loadRules()
const suites = await savedSuites(rules)
const labels = expectations(suites,rules)
const ask = withCompatibility(reviewEvidence(answer),hash(url+" "+model),new Map())
const ledger = await baselineFor(rules,suites,ask)
const errors = defects(suites,ledger)
const visited = new Set<string>()
const paths = {parents:0,blocked:0,direct:0,entry:0,other:0}
const delivery = {required:0,missing:0,excluded:0,wrong:0,ungraded:0}
for(const trace of [...suites.values()].flat()) for (const {key,events,parent} of prefixes(trace)) {
  if (visited.has(key)) continue
  visited.add(key)
  const graph = new Map<string,Match>()
  await matches(rules,events,ask,{graph,context:{model:"replay",previous:parent?ledger.get(parent)?.context:undefined}})
  const counts = traversal(rules,graph)
  for(const k of Object.keys(paths) as (keyof typeof paths)[]) paths[k]+=counts[k]
  const {sent,decisions} = ledger.get(key)!
  for(const [id,d] of decisions) assert.equal(graph.get(id)!.applicable,d.applicable)
  const expected = labels.get(key)!
  for(const id of sent) if(!expected.has(id)) delivery.ungraded++
  // Only evaluate delivery where the suite establishes that it is due.
  // Two tool requests carry a disclosure from their own preceding prompt.
  const event = events.at(-1)!
  if(event.kind==="stop") continue
  for(const [id,applies] of expected) {
    if (!applies) {
      delivery.excluded++
      if(sent.has(id)) delivery.wrong++
    } else if(event.kind==="request") {
      assert(parent && labels.get(parent)?.get(id))
    } else {
      assert(event.kind==="prompt" || event.kind==="result" && event.success)
      delivery.required++
      if(!sent.has(id)) delivery.missing++
    }
  }
}
console.log({prefixes:visited.size,requests:seen.size,questions,tokens,paths,delivery,failedPrefixes:errors.size})
assert.equal(seen.size,Object.keys(receipts).length)
assert.equal(errors.size,0,"Existing session expectations changed")
assert.equal(delivery.missing+delivery.wrong,0,"Guidance disagreed with an explicit label")
