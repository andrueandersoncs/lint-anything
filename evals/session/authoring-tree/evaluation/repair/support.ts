import { Schema } from "effect"
import { Suite, verifyTraces } from "../../../../../session/learning-store.ts"
import { replay, verifyFresh, type Suites } from "../../../../../session/replay.ts"
import { scoring, baseline } from "./fixtures.ts"
import { proposed } from "./confirm.ts"
import { revise } from "../contrast/revisions.ts"

const suites: Suites = new Map()
const peers: Suites = new Map()
const existing = revise(baseline, 2)
for (const { id, criteria } of existing)
  if (criteria) {
    const data = await Bun.file(".lint-anything/examples/session/" + id + ".json").json()
    peers.set(id, Schema.decodeUnknownSync(Suite)(data))
  }
for (const { id, criteria } of proposed)
  if (criteria) {
    const data = await Bun.file(import.meta.dir + "/examples/" + id + ".json").json()
    const traces = Schema.decodeUnknownSync(Suite)(data)
    verifyTraces(traces)
    suites.set(id, traces)
  }
for (const [id, traces] of suites)
  verifyFresh(new Map([...peers, ...suites, [id, traces.slice(0, 4)]]), traces.slice(4))

const rules = [...existing, ...proposed].sort((a, b) => (a.id < b.id ? -1 : 1))
await replay(rules, suites, await scoring("support"), [], "Split")
