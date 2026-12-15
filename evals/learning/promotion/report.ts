// Aggregate by convention to keep related scenarios together when resampling.
import { fixtures } from "./cases.ts"
import { hash } from "../drafts/model.ts"

type Reason = "activated" | "eligibility" | "guide" | "scope" | "replay"
type Measurement = { family: string; kind: string; reason: Reason }
const live = Bun.argv[2] === "live"
const source = import.meta.dir + "/measurements.json"
const out = "evals/results/learning/promotion"
const snapshot = live ? {} : await Bun.file(source).json()
for (const split of ["dev", "validation"] as const) {
  const cases = fixtures(split)
  const digest = hash(JSON.stringify(cases))
  if (live) {
    const run = await Bun.file(out + "/" + split + ".json").json()
    const measured: Measurement[] = run.measured
    if (run.digest !== digest || measured.length !== cases.length || measured.some((r, i) =>
      r.kind !== cases[i]!.kind || r.family !== cases[i]!.family)) throw Error("Mismatched cases")
    snapshot[split] = { digest, reasons: measured.map(r => r.reason) }
  }
  const { reasons } = snapshot[split] as { reasons: Reason[] }
  if (digest !== snapshot[split].digest || reasons.length !== cases.length) throw Error("Fixture drift")
  const rows = cases.map((c, i) => ({ ...c, reason: reasons[i]! }))
  const families = Object.values(Object.groupBy(rows, r => r.family)) as (typeof rows)[]
  const score = (sample: typeof rows, required: boolean) => {
    let tp = 0, fp = 0, fn = 0
    for (const row of sample) {
      // The old requirement unconditionally prevented every unguided activation.
      const active = row.reason === "activated" && (!required || !!row.guide)
      if (active && row.yes) tp++
      if (active && !row.yes) fp++
      if (!active && row.yes) fn++
    }
    return { tp, fp, fn, tn: sample.length - tp - fp - fn, accuracy: 1 - (fp + fn) / sample.length,
      precision: tp / (tp + fp), recall: tp / (tp + fn) }
  }
  console.log(split, rows.length, "cases in", families.length, "families")
  console.table({ required: score(rows, true), optional: score(rows, false),
    unwritten: score(rows.filter(row => !row.guide), false) })
  for (const [kind, group] of Object.entries(Object.groupBy(rows, r => r.kind))) {
    const errors = group!.filter(r => r.yes !== (r.reason === "activated"))
    console.log(kind, group!.length - errors.length, "/", group!.length,
      errors.map(r => r.family + ":" + r.reason).join(", "))
  }
  if (split === "dev") continue
  let seed = 20261215
  const draw = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
  const samples = Array.from({ length: 10000 }, () => {
    const sample = families.flatMap(() => families[Math.floor(draw() * families.length)]!)
    const optional = score(sample, false)
    return { ...optional, gain: optional.accuracy - score(sample, true).accuracy }
  })
  // An empirical bootstrap cannot estimate unseen false positives from zero observations.
  for (const key of ["accuracy", "recall", "gain"] as const) {
    const values = samples.map(s => s[key]).sort((a, b) => a - b)
    console.log(key, "95% family bootstrap", values[250], values[9749])
  }
}
if (live) await Bun.write(out + "/measurements.json", JSON.stringify(snapshot, null, 2) + "\n")
