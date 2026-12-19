import { parseRule, hash, validate } from "../../../../../session/rules.ts"
import type { Ask } from "../../../../../session/model.ts"
import { model, url } from "../../../incremental-plan.ts"
import { recorded, here } from "../../decision.ts"
import { archived } from "../contrast/graph.ts"
import { journeys, enforcement } from "../journeys.ts"
import { cases } from "../cases.ts"

const draft = await Bun.file(import.meta.dir + "/../draft/eval-enforcement.md").text()
export const original = parseRule(enforcement, draft)
export const baseline = (await archived()).filter(
  (rule) => ![enforcement, "eval-prevention", "eval-repair"].includes(rule.id)
)
export const graph = (rule: typeof original) => {
  const rules = [...baseline, rule].sort((a, b) => (a.id < b.id ? -1 : 1))
  validate(rules)
  return rules
}
export const previous = [...journeys]
for (const file of ["unseen", "second", "third", "holdout", "confirmation", "independent"])
  previous.push(...(await cases(file)))

const sources = ["scores", "followup", "independent-scores", "confirmation-scores", "reduced", "examples"]
const stages = ["tuning", "existing", "independent", "split", "reserve", "retry", "support", "paired", "balance", "scope"] as const

// Only exact ordered evidence and questions can share scores. Keep the two
// independent arms of verify.ts isolated and deduplicate concurrent requests.
export async function scoring(name: (typeof stages)[number]): Promise<Ask> {
  const index = name === "independent" ? 1 : stages.indexOf(name === "balance" ? "paired" : name)
  const files = [...sources, ...stages.slice(0, index).map((stage) => "repair/" + stage)]
  const cache = Object.assign(
    {},
    ...(await Promise.all(files.map((n) => Bun.file(here("evaluation/" + n + ".json")).json())))
  )
  const ask = await recorded("evaluation/repair/" + name)
  const seen = new Map<string, ReturnType<typeof ask>>()
  return async (state, questions) => {
    const key = hash(JSON.stringify({ model, url, evidence: state, questions }))
    const scores = cache[key]?.scores
    if (scores && (scores.length !== questions.length || scores.includes(null))) throw Error("Incomplete decision")
    if (!seen.has(key)) seen.set(key, scores ? Promise.resolve(scores) : ask(state, questions))
    return seen.get(key)!
  }
}
