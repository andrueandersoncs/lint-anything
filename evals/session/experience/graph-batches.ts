// Run from the project root. The recordings belong to this complete graph,
// including development rules. This is an offline replay of Gemini scores.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { matches, type Match } from "../../../session/engine.ts"
import { reviewEvidence, type Ask } from "../../../session/model.ts"
import { savedSuites } from "../../../session/pattern-audit.ts"
import { baselineFor, defects, expectations, prefixes } from "../../../session/replay.ts"
import { hash, loadRules, localCase } from "../../../session/rules.ts"
import { traversal } from "../../../timeline/traversal.ts"
import { model, url } from "../incremental-plan.ts"

const target = {model, format:"gemini"} as const
// The trial changes all three inputs together. It is a test of the
// complete candidate, never a causal estimate of any single change.
const dump = Bun.argv.includes("--requests")
const allLabels = Bun.argv.includes("--decisions")
const facts = Bun.argv.includes("--facts")
const stripped = Bun.argv.includes("--stripped")
const framing = Bun.argv.includes("--framing") ? await import("./question-framing.ts") : undefined
assert(!framing || facts && !allLabels, "Use --framing with --facts and optionally --requests or --detail")
const comparison = Bun.argv.includes("--pairs") ? await import("./question-pairs.ts") : undefined
assert(Number(dump)+Number(allLabels)+Number(!!comparison || Bun.argv.includes("--detail"))<=1, "Use --requests or --decisions separately from --pairs and --detail")
assert(Number(facts)+Number(stripped)+Number(!!comparison)<=1)
const receipts: Record<string,[number,number[]]> =
  await Bun.file(stripped ? Bun.argv[Bun.argv.indexOf("--stripped")+1]! : import.meta.dir+"/graph-batches.json").json()
const trial:typeof receipts = facts ? await Bun.file(import.meta.dir+"/graph-facts.json").json() : {}
const seen = new Set<string>()
let tokens = 0, questions = 0
const answer: Ask = async (input,qs)=>{
  const batch = facts || stripped ? qs.map(q=>{
    const instructions=q.instructions.replace(/^(Match|Guard) \[[^\]]+\] /,"")
    return {...q,instructions:facts ? instructions.replace(/^Does (this condition apply now|this event establish the following)\? /,"") : instructions}
  }) : qs
  const plan = planSessionRequests(input,batch,target)
  assert.equal(plan.oversized.length,0)
  assert.equal(plan.requests.length,1)
  let body = plan.requests[0]!.body
  if (facts && qs[0]!.instructions.startsWith("Match [")) {
    assert(qs.every(q=>q.instructions.startsWith("Match [")))
    const request = JSON.parse(body)
    for (const q of Object.values<{criteria?:unknown}>(request.questions)) delete q.criteria
    body = JSON.stringify(request)
  }
  const key = Bun.SHA256.hash(body,"hex")
  const receipt = trial[key] ?? receipts[key]
  assert(receipt,"No exact provider recording for "+key)
  const [usage,scores] = receipt
  assert.equal(scores.length,qs.length)
  assert(scores.every(s=>Number.isFinite(s) && s>=0 && s<=1))
  if (!seen.has(key)) {
    comparison?.compare(input,qs,scores)
    if (framing) {
      if (qs[0]!.instructions.startsWith("Match [")) framing.compare(input,batch,scores)
    } else if (dump) console.log(JSON.stringify({key,body,scores}))
    seen.add(key)
    tokens+=usage
    questions+=qs.length
  }
  return scores
}
answer.model = target
const rules = (await loadRules()).map(r=>facts ? localCase(r) : r)
const byId=new Map(rules.map(r=>[r.id,r]))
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
  // Show every incoming path, including the first unanswered question.
  // The fixtures are synthetic. This reporter never opens a session log.
  const expected = labels.get(key)!
  const targets = allLabels ? expected.keys() : !comparison && !framing && Bun.argv.includes("--detail") ? errors.get(key)?.keys() : undefined
  for (const target of targets ?? []) {
    const error = errors.get(key)?.get(target)
    const path=new Set([target])
    for (const id of path) for (const parent of byId.get(id)?.parents ?? []) path.add(parent)
    const evidence=[...path].map(id=>{
      const rule=byId.get(id)!, node=graph.get(id)!
      return {id,parents:rule.parents,match:rule.match,when:rule.when,source:node.source,
        score:node.score ?? node.condition?.score,reason:node.reason,applicable:node.applicable ?? "unknown"}
    })
    console.log(JSON.stringify({events,...(allLabels ? {target,required:expected.get(target)} : {}),error,delivered:sent.has(target),evidence}))
  }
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
comparison?.report()
framing?.report()
const expectedDecisions=[...labels.values()].reduce((sum,row)=>sum+row.size,0)
const failedDecisions=[...errors.values()].reduce((sum,row)=>sum+row.size,0)
const examples=[...suites.values()].flat()
const assertions=examples.reduce((n,t)=>n+t.expect.length+Object.keys(t.peers ?? {}).length,0)
if (!dump && !allLabels && !framing) console.log({examples:examples.length,assertions,expectedDecisions,failedDecisions,prefixes:visited.size,requests:seen.size,questions,tokens,paths,delivery,failedPrefixes:errors.size})
if (facts) {
  assert(Object.keys(trial).every(key=>seen.has(key)))
  assert.equal(seen.size,1580)
} else assert.equal(seen.size,Object.keys(receipts).length)
if ((facts || stripped) && !Bun.argv.includes("--strict")) {
  // These two frozen counterfactuals document failures. The production
  // assertion below and both --strict trials always require zero failures.
  assert.deepEqual([delivery.required,delivery.missing,delivery.wrong,errors.size],
    facts ? [197,19,0,66] : [197,32,22,108])
} else {
  assert.equal(errors.size,0,"Existing session expectations changed")
  assert.equal(delivery.missing+delivery.wrong,0,"Guidance disagreed with an explicit label")
}
