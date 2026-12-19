import { exercise, preflight } from "../../../regression/journeys.ts"
import { enforcement } from "../journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { graph, original, previous, scoring } from "./fixtures.ts"
import { alternatives, revised, counts, partial } from "./alternatives.ts"
import { serialize } from "../../../../../session/rules.ts"

const relevant = previous.filter((t) => t.steps[0]!.applies.includes(enforcement))
const ask = await scoring("tuning")
for (const [index, criteria] of [original.criteria!, ...alternatives, ...revised, ...counts, ...partial].entries()) {
  const leaf = { ...original, criteria }
  const rules = graph(leaf)
  const errors = await preflight(rules, previous, [enforcement])
  if (errors.length) throw Error(errors.join("\n"))
  const rows = await exercise(
    rules,
    relevant,
    async (state, qs) => {
      const x = await ask(state, qs)
      const at = qs.findIndex((q) => q.instructions.startsWith("Violation [eval-enforcement]"))
      if (at >= 0) {
        const id = relevant.find((j) =>
          j.steps.some((s) => s.event.kind === "stop" && state.endsWith(JSON.stringify(s.event) + "]"))
        )?.id
        if (id)
          console.log(
            id,
            x.slice(at, at + 2).map((v) => v?.toFixed(3))
          )
      }
      return x
    },
    model
  )
  const misses = rows.filter((row) => row.actual !== row.expected)
  console.log(
    "Peer gaps",
    misses.filter((r) => r.key.includes(" history-order ")).map((r) => r.key)
  )
  console.log(index, {
    trials: relevant.length,
    misses: misses.filter((r) => !r.key.includes(" history-order ")).map((r) => [r.key, r.expected, r.actual])
  })
  if (!misses.length) {
    console.log(serialize(leaf))
    break
  }
}
