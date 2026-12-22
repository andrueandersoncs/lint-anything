// Replay the full consumer graph before and after adding the recovery
// instruction. Compare real recorded provider requests, not elapsed time.
import assert from "node:assert/strict"
import { files } from "../../../package.json"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence, type Ask } from "../../../session/model.ts"
import { reviewDraft, quietReport, type Suites } from "../../../session/replay.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import { model, url } from "../incremental-plan.ts"

const scores = await Bun.file(import.meta.dir+"/../contextual-project-scores.json").json()
const id = "la-recovery"
const rules = (await loadRules()).filter(r => files.includes(".lint-anything/session/"+r.id+".md"))
const before = rules.filter(r => r.id !== id)
const suites:Suites = new Map()
for (const rule of rules) if (rule.criteria)
  suites.set(rule.id,await Bun.file(".lint-anything/examples/session/"+rule.id+".json").json())

async function measure(reuse: boolean) {
  const counts = {requests:0,tokens:0}
  const provider:Ask = async (evidence,questions) => {
    const key = hash(JSON.stringify({model,url,evidence,questions}))
    const result = scores[key]
    assert(result, "Missing recorded decision "+key)
    counts.requests += result.requests
    counts.tokens += result.tokens
    return result.scores
  }
  const ask = withCompatibility(reviewEvidence(provider,reuse),model,new Map())
  const report = quietReport()
  const ledger = await reviewDraft(before,rules,suites,id,ask,report,"Draft")
  return {ledger,report,counts}
}
const cold = await measure(false)
const warm = await measure(true)
assert.deepEqual(cold.ledger,warm.ledger)
assert.deepEqual(cold.report,warm.report)
assert(warm.counts.requests < cold.counts.requests && warm.counts.tokens < cold.counts.tokens)
console.log({prefixes:warm.ledger.size, cold:cold.counts, reused:warm.counts})

// In-flight identical checks coalesce. Incomplete evidence cannot linger
// in the next attempt, and changing any question is a new comparison.
let calls = 0
const checked = reviewEvidence(async (_,questions) => {
  calls++
  return questions.map(() => calls === 1 ? undefined : 1)
})
const question = {instructions:"Needed?",criteria:{true:"yes",false:"no"}}
await assert.rejects(checked("a",[question]))
await Promise.all([checked("a",[question]),checked("a",[question])])
await checked("a",[{...question,instructions:"Different?"}])
await checked("b",[question])
assert.equal(calls,4)
