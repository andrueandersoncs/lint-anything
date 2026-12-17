import { conventions } from "./coding-cross-plan.ts"
import { hash, serialize } from "../../session/rules.ts"
const { rows } = await Bun.file(import.meta.dir + "/coding-cross.json").json()
const observations = conventions.map((c) => {
  const r = rows.find((row: { id: string }) => row.id === c.id)
  if (!r?.engine?.value || r.answers.length !== 4) throw Error("Incomplete host cycle")
  const d = r.engine.value
  const rule = serialize({ id: c.id, match: d.match, body: d.body, criteria: { true: d.violation, false: d.pass } })
  if (r.verified && r.verified !== hash(rule)) throw Error("Unexpected rule version")
  return {
    id: c.id,
    stage: r.stage,
    transferred: r.stage === "complete" && r.transfer[0] && !r.transfer[1],
    commands: r.answers.map((answer: { value?: { op: string } }) => answer.value?.op),
    geminiRequests: r.measurements.length,
    inputTokens: r.measurements.reduce((sum: number, m: { tokens: number }) => sum + m.tokens, 0),
    hostUSD: Number(
      (r.engine.cost + r.answers.reduce((sum: number, answer: { cost: number }) => sum + answer.cost, 0)).toFixed(7)
    )
  }
})
console.log(
  JSON.stringify(
    { completed: observations.filter((o) => o.transferred).length, attempted: observations.length, observations },
    null,
    2
  )
)
