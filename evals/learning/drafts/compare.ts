import { pairedInterval, type Scored } from "../../../src/score.ts"
import { rates, type Row } from "./score.ts"
import type { Method } from "./write.ts"

export function choose(results: Map<Method, ReturnType<typeof rates>>) {
  const baseline = results.get("baseline")!
  let winner: Method = "baseline"
  for (const [method, r] of results) {
    if (
      r.recall > baseline.recall &&
      r.allowed >= baseline.allowed - 0.02 &&
      r.balanced > results.get(winner)!.balanced
    )
      winner = method
  }

  return winner
}

export function compare(baseline: Row[], proposed: Row[], samples: number) {
  if (
    baseline.length !== proposed.length ||
    baseline.some((row, i) => {
      const other = proposed[i]!
      return row.id !== other.id || row.label !== other.label || row.repo !== other.repo || row.family !== other.family
    })
  )
    throw new Error("Unpaired comparison")

  const before = rates(baseline)
  const after = rates(proposed)
  function intervals(group: "repo" | "family") {
    const cluster = (rows: Row[]): Scored<Row>[] =>
      rows.map((subject) => ({
        subject,
        group: subject[group],
        label: subject.label,
        score: subject.score
      }))
    const a = cluster(baseline)
    const b = cluster(proposed)
    const interval = (metric: "balanced" | "recall" | "allowed") =>
      pairedInterval(a, b, (sample) => rates(sample.map((s) => s.subject))[metric], samples)
    return {
      clusters: new Set(a.map((s) => s.group)).size,
      balanced: interval("balanced"),
      recall: interval("recall"),
      allowed: interval("allowed")
    }
  }
  const repo = intervals("repo")
  const family = intervals("family")
  const clearImprovement =
    repo.balanced[0] > 0 &&
    family.balanced[0] > 0 &&
    after.recall > before.recall &&
    after.allowed >= before.allowed - 0.02
  return {
    before,
    after,
    files: new Set(baseline.map((s) => s.file)).size,
    delta: {
      balanced: after.balanced - before.balanced,
      recall: after.recall - before.recall,
      allowed: after.allowed - before.allowed
    },
    repo,
    family,
    clearImprovement
  }
}
