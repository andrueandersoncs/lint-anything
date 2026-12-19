// Keep all questions, including peers in the same request, exactly fixed.
// Use a separate recorder per round so repeated inputs reach the provider.
import { hash } from "../../../../../session/rules.ts"
import type { Question } from "../../../../../src/decision-model.ts"
import { recorded } from "../../decision.ts"

type Probe = { evidence: string; questions: readonly Question[] }
export async function vary(old: string, current: string, revision: Probe, preparation: Probe) {
  const calls = [old, current, ...Array.from({ length: 4 }, (_, i) => hash("native-diagnosis-call:" + i))]
  if (
    new Set(calls).size !== 6 ||
    revision.evidence !== preparation.evidence ||
    revision.evidence.split(current).length !== 3
  )
    throw Error("Expected one linked request and result")
  const probes = { revision, preparation }
  const rows = []
  for (let round = 1; round <= 3; round++) {
    const ask = await recorded("progressive/next/native-diagnosis-id-" + round)
    for (const id of calls.toSorted((a, b) => hash(round + a).localeCompare(hash(round + b)))) {
      const evidence = revision.evidence.replaceAll(current, id)
      const row: Record<string, number | string> = { round, id }
      const entries = Object.entries(probes)
      for (const [name, { questions }] of round === 2 ? entries.reverse() : entries) {
        const scores = await ask(evidence, questions)
        const score = scores[questions.findIndex((q) => q.instructions.startsWith("Match [la-verify-replay]"))]
        if (score === undefined) throw Error("Missing score")
        row[name] = score
      }
      rows.push(row)
    }
  }
  console.table(rows)
  for (const id of calls) {
    const group = rows.filter((row) => row.id === id)
    if (
      group.length !== 3 ||
      group.some((r) => r.preparation !== group[0]!.preparation || r.revision !== group[0]!.revision)
    )
      throw Error("Changed repeat outcome")
    if (Number(group[0]!.preparation) < 0.8) throw Error("Preparation lost on an equivalent request")
  }
}
