// Verify the current local verdict contract on the full consumer graph.
// Replay the earlier cost measurement separately with its original inputs.
import assert from "node:assert/strict"
import { files } from "../../../package.json"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence, withModel, type Ask } from "../../../session/model.ts"
import { Mismatch, reviewDraft, quietReport, type Suites } from "../../../session/replay.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import { model } from "../incremental-plan.ts"
import { recordedContext } from "../recorded-context.ts"

const id = "la-recovery"
const rules = (await loadRules()).filter(r => files.includes(".lint-anything/session/"+r.id+".md"))
// Live control for a rejected proposal. No new instruction, guidance or
// examples. Check the packaged graph twice with the same provider answers.
if (Bun.argv.includes("--live")) {
  const cases: Suites = new Map()
  for (const rule of rules) if (rule.criteria)
    cases.set(rule.id,await Bun.file(".lint-anything/examples/session/"+rule.id+".json").json())
  const report = quietReport()
  let calls = 0, total = 0, failed = false
  await withModel(async (provider,key) => {
    const count = (ask: Ask, increment: () => void): Ask => Object.assign(
      async (...args: Parameters<Ask>) => { increment(); return ask(...args) }, ask)
    const cached = reviewEvidence(count(provider, () => calls++), !key.includes("+"))
    const evidence = count(cached, () => total++)
    const ask = key.includes("+") ? evidence : withCompatibility(evidence,hash(key),new Map())
    try {
      await reviewDraft(rules,rules,cases,undefined,ask,report,"Control")
    } catch (error) {
      if (!(error instanceof Mismatch)) throw error
      failed = true
      console.log(error.counts)
    }
  },240_000)
  const baseline = report.filter(line=>line.startsWith("Control baseline | "))
  console.log(JSON.stringify({rules:rules.length,leaves:cases.size,calls,total,
    failures:Object.fromEntries(Object.entries(Object.groupBy(baseline,line=>line.split(" | ")[1]!))
      .map(([name,rows])=>[name,rows!.length]))}))
  process.exit(failed ? 1 : 0)
}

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
