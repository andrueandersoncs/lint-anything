// AC 4.2 and 4.4. Compare the algorithms on E's recorded answers. The live
// D arm had its own scores and remains separate in the timing comparison.
import { planRequests } from "../../src/decision-model.ts"
import { hash } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import { fixture, model, sample, studyName, url, type Arm, type Pair } from "./incremental-plan.ts"
import { trial, type Row } from "./incremental-trial.ts"

const sha = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
const key = hash(url + " " + model)
const study = studyName(Bun.argv[2])
const pairs = await sample(study)
const totals = { pairs: 0, prefixes: 0, decisions: 0, disclosures: 0, reusedBatches: 0, reusedQuestions: 0 }

async function replay(pair: Pair, rows: Row[], arm: Arm) {
  const { rules, events } = fixture(pair, study)
  const state: State = { events: [], active: [], seen: [] }
  const session = hash(pair.domain.name)
  const incremental = arm === "E" ? { model: key, matches: new Map<string, number>() } : undefined
  const results = []
  if (rows.length !== events.length) throw Error("Unexpected prefix count for " + pair.domain.name)
  for (const [prefix, event] of events.entries()) {
    const row = rows[prefix]!
    const where = pair.domain.name + " " + arm + " prefix " + prefix
    if (row.prefix !== prefix) throw Error("Unexpected order at " + where)
    // Only the unrelated read has unchanged evidence. D must reconstruct
    // all cold match questions in order. Compatibility and verdict scores
    // always come from the current prefix, even if their inputs repeat.
    const reused = arm === "D" && prefix === 1
      ? rows[0]!.batches.filter(b => b.matches && b.scores.every(s => s !== null))
      : []
    const count = reused.reduce((n, b) => n + b.scores.length, 0)
    if (arm === "D") {
      if (count !== row.reused) throw Error("Unexpected match reuse at " + where)
      totals.reusedBatches += reused.length
      totals.reusedQuestions += count
    }
    let cold = 0, current = 0
    advance(state, event)
    const result = await assess({ host: "codex", session, event },
      { session, state, id: hash(session + prefix), prior: [], revision: prefix + 1 }, rules, async (text, questions) => {
        const plan = planRequests(text, questions, { model, format: "gemini" })
        const digest = sha(plan.requests.map(r => r.body).join("\0"))
        const matches = questions[0]!.instructions.startsWith("Match [")
        const batch = matches && reused[cold]?.digest === digest ? reused[cold++] : row.batches[current++]
        if (plan.oversized.length || !batch || batch.digest !== digest || batch.matches !== matches ||
            batch.requests !== plan.requests.length || batch.scores.length !== questions.length)
          throw Error("Provider input mismatch at " + where)
        return batch.scores.map(score => score ?? undefined)
      }, key, incremental)
    if (cold !== reused.length || current !== row.batches.length) throw Error("Unused scores at " + where)
    const disclosed = result.observations.filter(o => o.disclosed).map(o => o.rule).sort()
    if (sha(JSON.stringify(result.decisions)) !== row.verdicts || !Bun.deepEquals(disclosed, row.disclosed) ||
        !!result.reply.block !== row.blocked || (result.reply.guidance?.length ?? 0) !== row.chars)
      throw Error("Recorded outcome mismatch at " + where)
    results.push(structuredClone({ result, state }))
  }
  return results
}

// First check the frozen source fingerprint and both original score streams.
const ledger = await trial("replay", study)
if (!ledger.finished || ledger.stopped) throw Error("A complete trial is required")
for (const pair of pairs) {
  const rows = ledger.rows.filter(r => r.index === pair.index && r.arm === "E")
  const full = await replay(pair, rows, "D")
  const incremental = await replay(pair, rows, "E")
  if (!Bun.deepEquals(full, incremental)) throw Error("Traversal mismatch for " + pair.domain.name)
  totals.pairs++
  for (const { result } of full) {
    totals.prefixes++
    totals.decisions += result.decisions.length
    totals.disclosures += result.observations.filter(o => o.disclosed).length
  }
}
console.log("Identical full and incremental replay on recorded E scores", totals)
