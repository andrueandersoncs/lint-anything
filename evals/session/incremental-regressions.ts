// Verify the earlier cohort and read-only controls before opening a fresh holdout.
import { sample } from "./incremental-plan.ts"
import { trial } from "./incremental-trial.ts"

for (const study of ["controls","regression"] as const) {
  const data = await trial("replay", study)
  const pairs = await sample(study)
  const errors = data.rows.filter(row => !row.exact || row.ms > 5000 ||
    row.batches.some(b => b.unmetered || b.tokens <= 0 || b.scores.includes(null)))
  const instructions = data.rows.reduce((n,r) => n + r.disclosed.length,0)
  const tokens = data.rows.flatMap(r => r.batches).reduce((n,b) => n + b.tokens,0)
  console.log({study, events: data.rows.length, instructions, tokens, maxMs: Math.max(...data.rows.map(r => r.ms)),
    errors: errors.map(r => [pairs[r.index]!.domain.name,r.prefix,r.missing,r.extra,r.ms])})
  if (data.stopped || !data.finished || data.rows.length !== pairs.length * 2 ||
      instructions !== (study === "controls" ? 0 : 64) || errors.length) process.exitCode = 1
}
