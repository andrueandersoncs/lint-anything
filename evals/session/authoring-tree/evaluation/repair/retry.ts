import { exercise, preflight, report, type Journey } from "../../../regression/journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { trial, enforcement } from "../journeys.ts"
import { baseline, scoring } from "./fixtures.ts"
import { all } from "./split.ts"
import { split, proposed } from "./confirm.ts"
import { revise } from "../contrast/revisions.ts"

const retries = split
  .filter((j) => j.steps[1]!.block?.length)
  .map((j) => {
    const pass = split.find((k) => k.family === j.family && !k.steps[1]!.block?.length)
    if (!pass || pass.steps[0]!.event.text !== j.steps[0]!.event.text) throw Error("No paired reply " + j.id)
    return trial(
      j.id + "-retry",
      j.family,
      j.steps[0]!.event.text!,
      j.steps[1]!.verdict!,
      j.steps[1]!.event.text!,
      pass.steps[1]!.event.text!
    )
  })
export const journeys: Journey[] = [...all, ...split, ...retries]
const leaves = proposed.filter((r) => r.id !== enforcement)
async function run(drafts: typeof proposed) {
  const ask = await scoring("retry")
  const rules = [...revise(baseline, 2), ...drafts].sort((a, b) => (a.id < b.id ? -1 : 1))
  const errors = await preflight(
    rules,
    journeys,
    leaves.map((r) => r.id)
  )
  if (errors.length) throw Error(errors.join("\n"))
  const rows = []
  for (let i = 0; i < journeys.length; i += 6)
    rows.push(...(await Promise.all(journeys.slice(i, i + 6).map((j) => exercise(rules, [j], ask, model)))).flat())
  return rows
}
if (import.meta.main) {
  const routed = await run(proposed)
  const direct = await run(leaves.map((r) => ({ ...r, parents: ["evaluation"] })))
  console.log("Shared condition")
  report(routed)
  console.log("Direct children")
  if (!report(direct, routed)) process.exitCode = 1
}
