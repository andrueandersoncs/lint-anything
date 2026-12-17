// AC 3.5. Aggregate only saved observations, no live API dependency.
import { digest, lessons, plan } from "./coding-memory-plan.ts"
import { memoryPath } from "./coding-memory.ts"
const load = async (name: string, n: number) => {
  const data = await memoryPath(name).json()
  if (data.digest !== digest || data.rows.length !== n) throw Error("Incomplete " + name)
  return data.rows
}
const authors = await load("authors", 4)
const suffix = Bun.argv.includes("scoped") ? "-scoped" : Bun.argv.includes("deployment") ? "-deployment" : ""
const promotions = await load("promotions"+suffix, 4)
const attempts = promotions.map(({ id, version, failure }: { id: string; version?: string; failure?: string }) => ({
  id,
  version,
  failure
}))
const records: Array<{
  arm: string
  family: string
  model: string
  relevant: boolean
  valid: boolean
  accurate: boolean
  usesLabel: boolean
  satisfied: boolean
  disclosed: boolean
  duration: number
  cost: number
}> = []
for (const arm of ["empty", "learned"]) {
  const source = await load(arm==="empty" ? arm : arm+suffix, 24)
  for (const lesson of lessons)
    for (const model of plan.models)
      for (const [index, [, fact]] of lesson.tasks.entries()) {
        const id = [lesson.id, model, index].join("/")
        const r = source.find((r: { id: string }) => r.id === id)
        if (!r) throw Error("Missing " + id)
        const relevant = index < 2
        const valid = !!r.receipt && !r.failure && r.model === model
        const accurate = valid && new RegExp(fact, "i").test(r.answer)
        const usesLabel = valid && r.answer.startsWith(lesson.label)
        records.push({
          arm,
          family: lesson.id,
          model,
          relevant,
          valid,
          accurate,
          usesLabel,
          satisfied: accurate && (!relevant || usesLabel),
          disclosed: !!r.disclosed,
          duration: r.ms,
          cost: r.cost ?? 0
        })
      }
}
const summary = Object.fromEntries(
  ["empty", "learned"].map((arm) => {
    const rows = records.filter((r) => r.arm === arm)
    const count = (accept: (r: (typeof rows)[number]) => boolean) => rows.filter(accept).length
    const relevant = rows.filter((r) => r.relevant)
    return [
      arm,
      {
        attempted: rows.length,
        valid: count((r) => r.valid),
        facts: count((r) => r.accurate),
        relevant: relevant.length,
        firstPass: count((r) => r.relevant && r.satisfied),
        missingLabel: count((r) => r.relevant && r.accurate && !r.usesLabel),
        matched: count((r) => r.relevant && r.disclosed),
        nearMisses: count((r) => !r.relevant),
        falseDisclosures: count((r) => !r.relevant && r.disclosed),
        hostUSD: Number(rows.reduce((sum, r) => sum + r.cost, 0).toFixed(7))
      }
    ]
  })
)
const diffs = lessons.map((lesson) => {
  const passed = (arm: string) =>
    records.filter((r) => r.relevant && r.arm === arm && r.family === lesson.id && r.satisfied).length
  return (passed("learned") - passed("empty")) / 4
})
let seed = plan.seed
const mean = (values: number[]) => values.reduce((x, y) => x + y, 0) / values.length
const bootstrap = Array.from({ length: 10000 }, () =>
  mean(diffs.map(() => diffs[(seed = (seed * 16807) % 2147483647) % diffs.length]!))
).sort((a, b) => a - b)
console.log(
  JSON.stringify(
    {
      digest,
      attempts,
      summary,
      authorUSD: Number(authors.reduce((sum: number, r: { cost: number }) => sum + r.cost, 0).toFixed(7)),
      paired: records.every((r) => r.valid)
        ? { delta: mean(diffs), interval95: [bootstrap[250], bootstrap[9750]] }
        : null
    },
    null,
    2
  )
)
