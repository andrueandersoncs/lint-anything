// Verify the current local verdict contract on the full consumer graph.
// Replay the earlier cost measurement separately with its original inputs.
import assert from "node:assert/strict"
import { files } from "../../../package.json"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence, type Ask } from "../../../session/model.ts"
import { reviewDraft, quietReport, type Suites } from "../../../session/replay.ts"
import { loadRules } from "../../../session/rules.ts"
import { model } from "../incremental-plan.ts"
import { recordedContext } from "../recorded-context.ts"

const id = "la-recovery"
const rules = (await loadRules()).filter(r => files.includes(".lint-anything/session/"+r.id+".md"))
const before = rules.filter(r => r.id !== id)
assert(before.length < rules.length)
const suites:Suites = new Map([[id,await Bun.file(".lint-anything/examples/session/"+id+".json").json()]])

async function measure(reuse: boolean) {
  let requests = 0
  const provider:Ask = async (evidence,questions) => {
    requests++
    return questions.map(({instructions}) => {
      if (!/^(Violation|Compliance) /.test(instructions)) return 0
      const events = JSON.parse(evidence.split("\n")[1]!)
      assert.equal(events.length,1)
      assert.equal(events[0].kind,"stop")
      const violation = events[0].text.includes("without verification")
      return Number(instructions.startsWith("Violation") === violation)
    })
  }
  const ask = withCompatibility(reviewEvidence(provider,reuse),model,new Map())
  const report = quietReport()
  const ledger = await reviewDraft(before,rules,suites,id,ask,report,"Draft")
  return {ledger,report,requests}
}
const cold = await measure(false)
const warm = await measure(true)
assert.deepEqual(cold.ledger,warm.ledger)
assert.deepEqual(cold.report,warm.report)
assert(warm.requests < cold.requests)
console.log("Current scripted recovery replay",{prefixes:warm.ledger.size, cold:cold.requests, reused:warm.requests})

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

await recordedContext("experience/review-cache")
