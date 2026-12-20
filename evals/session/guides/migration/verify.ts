import { Schema } from "effect"
import { Suite, verifyTraces, type Trace } from "../../../../session/learning-store.ts"
import { replay, verifyFresh, type Suites } from "../../../../session/replay.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import { hash } from "../../../../session/rules.ts"
import { recorded, here } from "../../authoring-tree/decision.ts"
import { model, url } from "../../incremental-plan.ts"
import { development, fresh, examples, task } from "./cases.ts"
import { rules, keys } from "./hooks.ts"
const prior = rules.filter((r) => !r.id.startsWith("bun-"))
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
    [
      ...["reduced", "examples", "confirmation-scores", "contrast/scores", "contrast/review"].map(
        (s) => "evaluation/" + s
      ),
      "../guides/peer-scores",
      "../guides/scores"
    ].map((name) => Bun.file(here(name + ".json")).json())
  ))
)
const ask = await recorded("../guides/migration/verification")
function review() {
  return withCompatibility(
    async (evidence, questions) => {
      const key = hash(JSON.stringify({ model, url, evidence, questions }))
      return archived[key]?.scores ?? ask(evidence, questions)
    },
    hash(url + " " + model),
    new Map()
  )
}
const before = await replay(prior, suites, review(), [], "Before")
await replay(rules, suites, review(), [], "After", { before })
const next: Suites = new Map()
for (const key of keys) {
  const traces: Trace[] = []
  for (const panel of [development, fresh]) {
    const addition: Trace[] = []
    for (const [, text, ...want] of panel) {
      const prompt = { kind: "prompt" as const, text: want.length ? task(text) : text }
      if (want.includes(key) && want.length === 1) {
        for (const [i, reply] of examples[key].entries())
          addition.push({
            events: [prompt, { kind: "stop", text: reply }],
            expect: ["inconclusive", i === 0 ? "violation" : "pass"]
          })
      } else
        addition.push({ events: [prompt], expect: [want.includes(key) ? "inconclusive" : "inapplicable"] })
    }
    verifyTraces(addition)
    if (panel === fresh) verifyFresh(new Map([...suites, ["bun-" + key, traces]]), addition)
    traces.push(...addition)
  }
  next.set("bun-" + key, traces)
}
const ledger = await replay(rules, next, review(), [], "Clients")
for (const [id, traces] of next) {
  const file = Bun.file(".lint-anything/examples/session/" + id + ".json")
  if (Bun.argv[3] === "save") await Bun.write(file, JSON.stringify(traces, null, 2) + "\n")
  else if (!Bun.deepEquals(traces, await file.json())) throw Error("Changed suite " + id)
  for (const t of traces)
    if (ledger.get(JSON.stringify([t.events[0]]))!.sent.has(id) !== (t.expect[0] !== "inapplicable"))
      throw Error("Wrong disclosure " + id)
}
