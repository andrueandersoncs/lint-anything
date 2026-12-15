import { bootstrapInterval, type Scored } from "../../../src/score.ts"
import { output } from "./data.ts"

export type Decision = {
  id: string
  family: string
  file: string
  kind: string
  user: string
  expected: string
  action: string
}

export const learns = (action: string) => action === "create" || action === "refine"
export const metrics = (rows: Decision[]) => {
  const tp = rows.filter((r) => learns(r.expected) && learns(r.action)).length
  const predicted = rows.filter((r) => learns(r.action)).length
  const opportunities = rows.filter((r) => learns(r.expected)).length
  const correct = rows.filter((r) => r.expected === r.action).length
  return {
    tp,
    predicted,
    opportunities,
    correct,
    total: rows.length,
    candidates: rows.filter((r) => r.action === "candidate").length,
    precision: tp / predicted,
    recall: tp / opportunities,
    exact: correct / rows.length
  }
}
export function report(rows: Decision[]) {
  const cases: Scored<Decision>[] = rows.map((subject) => ({
    subject,
    group: subject.family,
    label: learns(subject.expected) ? "violates" : "complies",
    score: Number(learns(subject.action))
  }))
  const interval = (key: "precision" | "recall" | "exact") =>
    bootstrapInterval(cases, (sample) => metrics(sample.map((s) => s.subject))[key], 5000)
  const byKind = Object.fromEntries(
    [...new Set(rows.map((r) => r.kind))].map((kind) => {
      const group = rows.filter((r) => r.kind === kind)
      return [
        kind,
        Object.fromEntries(
          ["create", "refine", "candidate", "skip"].map((action) => [
            action,
            group.filter((r) => r.action === action).length
          ])
        )
      ]
    })
  )
  return {
    ...metrics(rows),
    byKind,
    families: new Set(rows.map((r) => r.family)).size,
    intervals: { precision: interval("precision"), recall: interval("recall"), exact: interval("exact") }
  }
}

if (import.meta.main)
  for (const split of ["dev", "test"]) {
    const read = async (variant: string): Promise<(Decision & { request: string })[]> =>
      Bun.file(output + "/feedback-" + split + "-" + variant + ".json").json()
    const baseline = await read("previous-guidance")
    const before = report(baseline)
    const reports = { "previous-guidance": before }
    let regression = false
    const variants = split === "dev" ? ["scope", "boundary"] : ["fixed"]
    for (const variant of variants) {
      const rows = await read(variant)
      if (
        rows.length !== baseline.length ||
        rows.some((r, i) => {
          const ref = baseline[i]!
          return (
            r.id !== ref.id ||
            r.kind !== ref.kind ||
            r.user !== ref.user ||
            r.file !== ref.file ||
            r.expected !== ref.expected
          )
        })
      )
        throw new Error("Unpaired feedback for " + variant)
      const sameRequests = rows.filter((r, i) => r.request === baseline[i]!.request).length
      const after = report(rows)
      if (variant === "fixed")
        regression =
          after.tp < before.tp ||
          after.predicted - after.tp > before.predicted - before.tp ||
          after.correct < before.correct ||
          after.candidates > before.candidates
      Object.assign(reports, { [variant]: { ...after, sameRequests } })
    }
    await Bun.write(output + "/feedback-" + split + ".json", JSON.stringify(reports, null, 2))
    console.log(split, reports)
    if (regression) throw new Error("Fixed baseline regressed on the paired feedback cases")
  }
