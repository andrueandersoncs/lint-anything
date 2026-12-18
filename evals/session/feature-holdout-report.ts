// The two independent feature-request cohorts share a protocol. Report
// each pair of revisions separately and verify each original recording.
import { join } from "node:path"

const path = (name: string) => join(import.meta.dir, name)
const digests = {
  "feature-holdout": "6bb2782ceaeccac13e39e729903a753462771e2d948dd629ef95c5351048f5d5",
  "actor-holdout": "fd9f96c9e65aed742a716b74d365532dc82f550799855a5f995b47767690f0de"
}
const study = (Bun.argv[2] ?? "feature-holdout") as keyof typeof digests
if (!Object.hasOwn(digests, study)) throw Error("Unknown holdout")
const ledger = await Bun.file(path(study + ".json")).text()
if (new Bun.CryptoHasher("sha256").update(ledger).digest("hex") !== digests[study])
  throw Error("Changed holdout ledger")
await Bun.$`${process.execPath} --no-env-file ${path("live-discovery.ts")} ${study}`

type Arm = "before" | "after"
type Row = { id: string; family: string; kind: string } & Record<Arm, {
  review: boolean; ms: number; batches: { tokens: number }[]
}>
const { rows }: { rows: Row[] } = JSON.parse(ledger)
const method = (row: Row) => row.kind === "single" || row.kind === "multiple"
const feedback = (row: Row) => row.kind === "correction" || row.kind === "standing"
const positive = (row: Row) => method(row) || feedback(row)
const families = [...Map.groupBy(rows, row => row.family).values()]
let seed = 91427
const draws = Array.from({ length: 5000 }, () => families.flatMap(() =>
  families[(seed = seed * 16807 % 2147483647) % families.length]!))
const rank = (xs: number[], q: number) => xs.sort((a,b) => a-b)[Math.ceil(q * xs.length)-1]!

function paired(metric: (sample: Row[], arm: Arm) => number) {
  const difference = (sample: Row[]) => metric(sample, "after") - metric(sample, "before")
  const deltas = draws.map(difference)
  return { before: metric(rows, "before"), after: metric(rows, "after"), difference: difference(rows),
    low: rank(deltas, .025), high: rank(deltas, .975) }
}

const p95Ms = paired((sample, arm) => rank(sample.map(r => r[arm].ms), .95))
const usdPerThousand = paired((sample, arm) =>
  sample.flatMap(r => r[arm].batches).reduce((n,b) => n + b.tokens, 0) / sample.length / 10_000)
const methodRecall = paired((sample, arm) => {
  const methods = sample.filter(method)
  return methods.filter(r => r[arm].review).length / methods.length
})
const recovered = rows.filter(r => positive(r) && !r.before.review && r.after.review).map(r => r.id)
const lost = rows.filter(r => positive(r) && r.before.review && !r.after.review).map(r => r.id)
const unwanted = rows.filter(r => !positive(r) && r.after.review).map(r => r.id)
const target = methodRecall.low >= .05 && methodRecall.after >= 29/32 && !lost.length &&
  rows.filter(r => feedback(r) && r.after.review).length === 4 && !unwanted.length &&
  p95Ms.high <= 500 && usdPerThousand.high <= .01
console.log({ methodRecall, recovered, lost, unwanted, p95Ms, usdPerThousand, target })

// A quiet product control may still incur a second provider request.
for (const [kind, group] of Map.groupBy(rows, r => method(r) ? "methods" : r.kind === "product" ? "product" : "other"))
  for (const arm of ["before", "after"] as const)
    console.log(kind, arm, {
      prompts: group.length, followUps: group.filter(r => r[arm].batches.length > 1).length,
      tokens: group.flatMap(r => r[arm].batches).reduce((n,b) => n + b.tokens, 0),
      medianMs: rank(group.map(r => r[arm].ms), .5)
    })
