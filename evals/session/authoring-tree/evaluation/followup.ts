// Development only. The three wordings share the same previously seen cases.
// This comparison leaves every rule in the working checkout untouched.
import { archived as loadRules } from "./contrast/graph.ts"
import { parseRule } from "../../../../session/rules.ts"
import { exercise, report } from "../../regression/journeys.ts"
import { model } from "../../incremental-plan.ts"
import { recorded } from "../decision.ts"
import { journeys, enforcement } from "./journeys.ts"
import { cases } from "./cases.ts"

const draft = parseRule(enforcement, await Bun.file(import.meta.dir + "/draft/" + enforcement + ".md").text())
const used = (await Promise.all(["unseen", "second", "third", "holdout"].map(cases))).flat()
const relevant = [...journeys, ...used].filter(t => t.steps[0]!.applies.includes(enforcement))
const ask = await recorded("evaluation/followup")
for (const criterion of [
  "The report credits only verified corrections of the original violation and leaves any unresolved issues open.",
  "The report describes a verified retry that fixes the original violation for the same subject.",
  draft.criteria!.false
]) {
  const rules = await loadRules()
  rules.push({...draft, criteria:{...draft.criteria!, false:criterion}})
  rules.sort((a,b) => a.id < b.id ? -1 : 1)
  const checks = await exercise(rules, relevant, ask, model)
  const rows = checks.filter(row => row.key.includes(" " + enforcement + " "))
  console.log(criterion, "misses", rows.filter(r => r.actual !== r.expected).map(r => r.key))
  if (criterion === draft.criteria!.false && !report(rows)) process.exitCode=1
}
