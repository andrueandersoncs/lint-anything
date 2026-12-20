// Keep every unsuccessful wording and the original evidence used to reject it.
// The initial provider harness uses legacy prompt-dependent compatibility.
// Check the deployed policy separately with the runtime's compatibility cache.
import { auditGraph } from "../authoring-tree/evaluation/baseline.ts"
import { validate, hash } from "../../../session/rules.ts"
import { provider, recorded } from "../authoring-tree/decision.ts"
import { panels } from "./trials.ts"
import { replay, verifyFresh } from "../../../session/replay.ts"
import { verifyTraces, type Trace } from "../../../session/learning-store.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { model, url } from "../incremental-plan.ts"
import type { Event, Rule } from "../../../session/types.ts"

const id = "development-audit"
const graph = await auditGraph()
const peer = graph.filter((r) => r.id !== id)
if (!process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const trial = await provider("../guides/scores")
const examples: Trace[] = []
const revisions: Record<string, Rule> = await Bun.file(import.meta.dir + "/revisions.json").json()
const historical: [string, number, number][] = [
  ["initial", 1, 5],
  ["scoped", 1, 2],
  ["ambiguous", 1, 2],
  ["combined", 1, 1],
  ["implicit", 1, 1],
  ["partial", 2, 1],
  ["observed", 2, 1],
  ["uncertain", 2, 2],
  ["prior", 3, 3],
  ["legacy", 3, 3]
]
for (const [name, sets, count] of historical) {
  const rule = revisions[name]!
  const rules = [rule, ...peer]
  validate(rules)
  let failed = 0
  for (const [set, answers] of panels.slice(0, sets)) {
    for (const [key, text, want] of set) {
      const prompt: Event = { kind: "prompt", text }
      const [first] = await trial(rules, [prompt])
      const expected = want ? "inconclusive" : "inapplicable"
      const decision = first!.decisions.find((r) => r.id === id)!
      if (first!.sent.includes(id) !== want || decision.applicable !== want || decision.verdict !== expected) {
        console.log(name, key, "expected", want, "observed", decision.applicable, first!.sent)
        failed++
      }
      if (key === set[0][0])
        for (const [report, expected] of answers) {
          const events: [Event, Event] = [prompt, { kind: "stop", text: report }]
          const last = (await trial(rules, events)).at(-1)!
          const actual = last.decisions.find((d) => d.id === id)?.verdict
          if (actual !== expected || !!last.reply.block !== (expected === "violation")) {
            console.log(name, key, expected, actual)
            failed++
          }
        }
    }
  }
  if (failed !== count) throw Error("Changed result " + name)
}
for (const [set, answers] of panels) {
  const traces: Trace[] = []
  for (const [key, text, want] of set) {
    const prompt: Event = { kind: "prompt", text }
    if (key === set[0][0]) {
      for (const [reply, verdict] of answers)
        traces.push({ events: [prompt, { kind: "stop", text: reply }], expect: ["inconclusive", verdict] })
    } else traces.push({ events: [prompt], expect: [want ? "inconclusive" : "inapplicable"] })
  }
  verifyTraces(traces)
  verifyFresh(new Map([[id, examples]]), traces)
  examples.push(...traces)
}
if (!Bun.deepEquals(examples, await Bun.file(".lint-anything/examples/session/" + id + ".json").json()))
  throw Error("Saved cases drifted")
const ask = await recorded("../guides/scores")
// These five attempts using the installed compatibility policy had
// one abstention each. Require the same specific lost reply on each trial.
for (const [name, set, miss] of [
  ["legacy", 2, 1],
  ["separate", 2, 1],
  ["concise", 2, 1],
  ["exclusive", 1, 0],
  ["package-only", 3, 0]
] as const) {
  const [prompts, answers] = panels[set]
  const [text, expected] = answers[miss]!
  const t = examples.find((t) => t.events[0].text === prompts[0][1] && t.events[1]?.text === text)!
  if (t.expect[1] !== expected) throw Error("Changed historical label")
  const review = withCompatibility(ask, hash(url + " " + model), new Map())
  const observation: Trace = { events: t.events, expect: ["inconclusive", "inconclusive"] }
  await replay([revisions[name]!, ...peer], new Map([[id, [observation]]]), review, [], "Known abstention " + name)
}
const router = withCompatibility(ask, hash(url + " " + model), new Map())
const ledger = await replay(graph, new Map([[id, examples]]), router, [], "Deployment")
for (const t of examples) {
  const first = ledger.get(JSON.stringify([t.events[0]]))!
  if (first.sent.has(id) !== (t.expect[0] !== "inapplicable")) throw Error("Unexpected disclosure")
}
await import("./peers.ts")
await import("./installed.ts")
await import("./source.ts")
