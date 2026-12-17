// Offline AC 3.5 report. Reading these observations never invokes a model.
import { digest, families, grade, jobs, settings } from "./memory-fresh-plan.ts"
import type { Row } from "./memory-fresh-live.ts"

const data: {digest:string,rows:Row[]} = await Bun.file(import.meta.dir + "/memory-fresh.json").json()
if (data.digest !== digest || data.rows.length !== jobs.length) throw Error("Unexpected or incomplete cohort")
const scored = jobs.map((job,i) => {
  const row = data.rows[i]!
  if (row.id !== job.id) throw Error("Missing scheduled job " + job.id)
  const expected = job.arm === "learned" && job.family.id === "release"
  const usable = !row.failure && !!row.receipt && job.model === row.model && !!row.answer
  const decision = row.decision
  if (expected !== !!decision || !!row.disclosed !== (decision?.status === "matched"))
    throw Error("Unexpected matching path " + row.id)
  if (decision?.score !== undefined) {
    const status = decision.score >= 0.8 ? "matched" : decision.score <= 0.2 ? "negative" : "uncertain"
    if (decision.status !== status) throw Error("Inconsistent disclosure " + row.id)
  }
  return {...row, ...grade(job,usable ? row.answer! : ""), usable, family:job.family.id, arm:job.arm,
    relevant:job.kind === "relevant"}
})
type Rows = typeof scored
const sum = (values: number[]) => values.reduce((a,b) => a+b,0)
function totals(rows: Rows) {
  const relevant = rows.filter(r => r.relevant)
  const near = rows.filter(r => !r.relevant)
  const times = rows.flatMap(r => r.totalMs ?? []).sort((a,b) => a-b)
  return {
    attempts: rows.length,
    valid: rows.filter(r => r.usable).length,
    facts: rows.filter(r => r.fact).length,
    relevant: relevant.length,
    firstPass: relevant.filter(r => r.pass).length,
    correctionsNeeded: relevant.filter(r => r.fact && !r.label).length,
    disclosed: relevant.filter(r => r.disclosed).length,
    nearMisses: near.length,
    nearFacts: near.filter(r => r.fact).length,
    falseDisclosures: near.filter(r => r.disclosed).length,
    codingUSD: +sum(rows.flatMap(r => r.cost ?? [])).toFixed(7),
    codingInput: sum(rows.flatMap(r => r.input ?? [])),
    codingOutput: sum(rows.flatMap(r => r.output ?? [])),
    geminiRequests: sum(rows.flatMap(r => r.decision?.requests ?? [])),
    geminiInput: sum(rows.flatMap(r => r.decision?.tokens ?? [])),
    medianMs: (times[7]! + times[8]!) / 2,
    p95Ms: times[15]
  }
}
const attempts = settings.attempts.map(({id,version,failure}) => {
  const relevant = scored.filter(r => r.relevant && r.family === id)
  const passed = (arm: string) => relevant.filter(r => r.arm === arm && r.pass).length
  return {id,version,failure,empty:passed("empty"),learned:passed("learned")}
})
const deltas = attempts.map(a => (a.learned-a.empty)/settings.models.length)
const mean = (values: number[]) => sum(values)/values.length
let seed = settings.seed
const interval = Array.from({length:settings.resamples},() =>
  mean(families.map(() => deltas[(seed = (seed*16807)%2147483647) % deltas.length]!))
).sort((a,b) => a-b)
const failures = scored.filter(r => !r.usable || r.decision?.status === "failed" ||
  (r.decision && r.decision.tokens === undefined)).map(r => r.id)
const uncertain = scored.filter(r => r.decision?.status === "uncertain").map(r => r.id)
console.log(JSON.stringify({
  digest, attempts, failures, uncertain,
  empty:totals(scored.filter(r => r.arm === "empty")),
  learned:totals(scored.filter(r => r.arm === "learned")),
  paired:failures.length ? null : {delta:mean(deltas),interval95:[interval[250],interval[9750]]}
},null,2))
