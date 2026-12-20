// Every previously saved case must keep its verdict and disclosures.
// Preserve the historical ledgers. Only changed batches require inference.
import { Schema } from "effect"
import { Suite, verifyTraces } from "../../../session/learning-store.ts"
import { replay, type Suites } from "../../../session/replay.ts"
import { auditGraph } from "../authoring-tree/evaluation/baseline.ts"
import { hash } from "../../../session/rules.ts"
import { recorded, here } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"

const id = "development-audit"
const candidate = await auditGraph()
const prior = candidate.filter((r) => r.id !== id)
const suites: Suites = new Map()
for (const rule of prior)
  if (rule.criteria) {
    const traces = Schema.decodeUnknownSync(Suite)(
      await Bun.file(".lint-anything/examples/session/" + rule.id + ".json").json()
    )
    verifyTraces(traces)
    suites.set(rule.id, traces)
  }
const archived = Object.assign(
  {},
  ...(await Promise.all(
    ["reduced", "examples", "confirmation-scores", "contrast/scores", "contrast/review"].map((name) =>
      Bun.file(here("evaluation/" + name + ".json")).json()
    )
  ))
)
if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ask = await recorded("../guides/peer-scores")
const before = await replay(
  prior,
  suites,
  (state, questions) => {
    const stored = archived[hash(JSON.stringify({ model, url, evidence: state, questions }))]
    if (!stored) throw Error("Missing original decisions")
    return Promise.resolve(stored.scores)
  },
  [],
  "Before"
)
await replay(
  candidate,
  suites,
  (state, questions) => {
    const stored = archived[hash(JSON.stringify({ model, url, evidence: state, questions }))]
    return stored ? Promise.resolve(stored.scores) : ask(state, questions)
  },
  [],
  "After",
  { before }
)
