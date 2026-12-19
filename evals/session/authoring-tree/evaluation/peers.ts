import { Schema } from "effect"
import { loadRules } from "../../../../session/rules.ts"
import { review as recorded } from "./contrast/graph.ts"
import { Suite, verifyTraces } from "../../../../session/learning-store.ts"
import { replay, verifyFresh, type Suites } from "../../../../session/replay.ts"
import { baseline } from "./baseline.ts"
import { claims, comparison } from "./journeys.ts"

const prior = await baseline()
const candidate = await loadRules()
const suites: Suites = new Map()
for (const rule of prior) if (rule.criteria) {
  const saved = await Bun.file(".lint-anything/examples/session/" + rule.id + ".json").json()
  const traces = Schema.decodeUnknownSync(Suite)(saved)
  verifyTraces(traces)
  suites.set(rule.id,traces)
}
const before = await replay(prior, suites, await recorded("skill-use/development"), [], "Original")
await replay(candidate, suites, await recorded("evaluation/reduced"), [], "Adopted", {before})
const additions: Suites = new Map()
for (const id of [claims, comparison]) {
  const saved = await Bun.file(".lint-anything/examples/session/"+id+".json").json()
  const traces = Schema.decodeUnknownSync(Suite)(saved)
  verifyTraces(traces)
  verifyFresh(new Map([...suites, [id,traces.slice(0,4)]]), traces.slice(4))
  additions.set(id,traces)
}
await replay(candidate, additions, await recorded("evaluation/examples"), [], "Added")
