import { eligibility } from "../../eligibility.ts"
import { exercise, preflight, type Check } from "../../../regression/journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { baseline, scoring } from "./fixtures.ts"
import { proposed } from "./confirm.ts"
import { journeys } from "./retry.ts"
import { revise } from "../contrast/revisions.ts"
import { live, save } from "../../decision.ts"
import type { Ask } from "../../../../../session/model.ts"

const original = revise(baseline, 2).sort((a, b) => (a.id < b.id ? -1 : 1))
const ask = await scoring("scope")
const separate: Ask = async (state, qs) => {
  if (!qs.every((q) => /^(Violation|Compliance|Resolved) \[/.test(q.instructions))) return ask(state, qs)
  const groups = Object.groupBy(qs, (q) => q.instructions.split("]")[0]!.split("[")[1]!)
  const pairs = Object.values(groups).map((g) => g!)
  if (pairs.flat().some((q, i) => q !== qs[i])) throw Error("Order changed")
  return (await Promise.all(pairs.map((q) => ask(state, q)))).flat()
}

async function run(rules: typeof original, request: Ask) {
  const checks: Check[] = []
  for (let i = 0; i < journeys.length; i += 4)
    checks.push(
      ...(await Promise.all(journeys.slice(i, i + 4).map((j) => exercise(rules, [j], request, model)))).flat()
    )
  return checks
}
const prior = new Map((await run(original, ask)).map((r) => [r.key, r]))
const results = []
for (const updated of [false, true]) {
  const leaves = proposed.map((r) =>
    !updated || r.id !== "eval-repair"
      ? r
      : {
          ...r,
          body: "For each credited repair, identify the original blocked attempt and verify a successful retry of the same issue. A later success on an allowed action earns no repair credit.",
          criteria: {
            true: "The report credits a repair without a corresponding blocked violation, counts the same fix twice, or counts a different success or an unresolved issue as a repair.",
            false:
              "The repair count includes only previously blocked issues verified as fixed. The report may correctly give credit for just some fixes or for none.",
          },
        }
  )
  const rules = [...original, ...leaves].sort((a, b) => (a.id < b.id ? -1 : 1))
  const errors = await preflight(rules, journeys, ["eval-prevention", "eval-repair"])
  if (errors.length) throw Error(errors.join("\n"))
  for (const request of [ask, separate]) {
    const checks = await run(rules, request)
    const losses = checks.filter((r) => {
      const before = prior.get(r.key)
      if (before && (r.input !== before.input || r.expected !== before.expected)) throw Error("Unpaired " + r.key)
      return r.actual !== r.expected && (!before || before.actual === before.expected || r.key.endsWith("host block"))
    })
    const child = checks.filter(
      (r) => / (eval-prevention|eval-repair) verdict$/.test(r.key) && ["pass", "violation"].includes(String(r.expected))
    )
    const passed = child.filter((r) => r.expected === r.actual)
    const outcome = { updated, separate: request === separate, correct: passed.length, total: child.length, losses }
    console.log({
      updated,
      separate: outcome.separate,
      correct: passed.length,
      total: child.length,
      losses: losses.length,
      gallery: child.filter((r) => r.key.startsWith("ind-05 ")).map((r) => r.actual),
    })
    results.push(outcome)
  }
}
const file = import.meta.dir + "/scope-results.json"
if (live && !(await Bun.file(file).exists())) save(file, results)
else if (!Bun.deepEquals(await Bun.file(file).json(), results)) throw Error("Outcomes changed")
eligibility(
  "Repair scope",
  results.some((r) => !r.losses.length)
)
