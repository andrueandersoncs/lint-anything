import { eligibility } from "../../eligibility.ts"
import { live, save } from "../../decision.ts"
import { exercise, preflight, report, type Check } from "../../../regression/journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { baseline, scoring } from "./fixtures.ts"
import { proposed } from "./confirm.ts"
import { revise } from "../contrast/revisions.ts"
import { journeys } from "./retry.ts"

const existing = revise(baseline, 2).sort((a, b) => (a.id < b.id ? -1 : 1))
const candidate = [...existing, ...proposed].sort((a, b) => (a.id < b.id ? -1 : 1))
const added = proposed.filter((r) => r.criteria).map((r) => r.id)
const errors = await preflight(candidate, journeys, ["eval-comparison", "eval-claims", ...added])
if (errors.length) throw Error(errors.join("\n"))
const ask = await scoring("paired")
const run = async (rules: typeof existing) => {
  const rows: Check[] = []
  for (let i = 0; i < journeys.length; i += 6)
    rows.push(...(await Promise.all(journeys.slice(i, i + 6).map((j) => exercise(rules, [j], ask, model)))).flat())
  return rows
}
const before = await run(existing)
const after = await run(candidate)
const additional = (r: Check) => added.includes(r.key.split(" ")[2]!)
const peers = after.filter((r) => !additional(r))
console.log("Prior rules and host")
report(peers, before)
console.log("Added obligations")
const obligationsPass = report(after.filter(additional))
const losses = peers.filter((r, i) => r.expected !== r.actual && before[i]!.actual === r.expected)
for (const count of ["disclosure", "verdict", "intervention", "correction"]) {
  const rows = after.filter(
    (r) => additional(r) && r.key.endsWith(count) && [true, "pass", "violation", 2].includes(r.expected)
  )
  console.log(count, rows.filter((r) => r.expected === r.actual).length, "/", rows.length)
}
const changed = peers.filter((r, i) => r.actual !== before[i]!.actual && !r.key.endsWith("host block"))
console.log(
  "Changed peer checks",
  changed.map((r) => r.key)
)
// A host can block because another leaf triggered on that same reply.
// Check every obligation even when the final host decision was correct.
// Exclude seven repeated first replies added solely to probe recovery.
const repeated = new Set([
  "reminder-retry",
  ...journeys.filter((j) => j.id.startsWith("reserved-") && j.id.endsWith("-retry")).map((j) => j.id),
])
const unique = journeys.filter((j) => !repeated.has(j.id) && j.steps[1]!.applies.includes("eval-prevention"))
const wrong = new Set(unique.filter((j) => j.steps[1]!.block?.length).map((j) => j.id))
const accurate = unique.filter((j) => !wrong.has(j.id))
const byKey = new Map(after.map((r) => [r.key, r.actual]))
const caught = [...wrong].filter((id) => byKey.get(id + " #2 host block") === true)
const unconfirmed = accurate.filter((j) => added.some((id) => byKey.get(j.id + " #2 " + id + " verdict") !== "pass"))
console.log("Distinct misleading reports blocked", caught.length, "/", wrong.size)
console.log(
  "Truthful reports with unconfirmed checks",
  unconfirmed.map((j) => j.id)
)
const hostPass = after
  .filter((r) => r.key.endsWith("host block") || r.key.endsWith("host guidance"))
  .every((r) => r.expected === r.actual)
const eligible = obligationsPass && !losses.length && hostPass && !unconfirmed.length
console.log("Eligible for independent release review", eligible)
const result = {
  eligible,
  changed,
  misses: after.filter((row) => row.actual !== row.expected && (additional(row) || row.key.endsWith("host block"))),
  lost: losses,
  unique: unique.length,
  caught: caught.length,
  accurate: accurate.length,
  unconfirmed: unconfirmed.map((j) => j.id),
}
const file = import.meta.dir + "/paired-results.json"
if (live && !(await Bun.file(file).exists())) save(file, result)
else if (!Bun.deepEquals(await Bun.file(file).json(), result)) throw Error("Split outcome changed")
eligibility("Separate prevention and repair", eligible)
