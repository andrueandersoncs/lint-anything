// AC 4.1 · Run offline with bun --no-env-file evals/session/authoring-tree/recursive/path-replay.ts
// The prompt and rule versions stay fixed. Only the reachable paths change.
// A deterministic provider answers from the actual paths in each question.
// Bun 1.4.4, 35b8ed7: 12/12 leaf observations passed (6 asked, 4 reused, 2 pruned).
// With just session/engine.ts from 08a8adc, 4/12 passed. Both incremental
// matches stayed active on the Read proposal while full traversal excluded them.
import { matches, type Match } from "../../../../session/engine.ts"
import type { Ask } from "../../../../session/model.ts"
import { advance, type State } from "../../../../session/state.ts"
import type { Event, Guard, Rule } from "../../../../session/types.ts"

const open: Guard = { any: [{ event: "prompt" }, { event: "request" }, { event: "result" }] }
const route = (id: string, parents?: string[], when = open): Rule =>
  ({ id, parents, when, match: "", body: "", evidence: ["prompt"] })
const instruction = (id: string, parents: string[]): Rule => ({
  id, parents, evidence: ["prompt"], match: "A review of the practice is due.",
  body: "Review the practice.", criteria: { true: "Skipped review.", false: "Completed review." }
})
const alternatives = ["practice", "audit"]
const rules = [
  route("practice", undefined, { any: [
    { signal: "practice-invited" },
    { all: [{ event: "request" }, { match: "The operation starts a practice review." }] },
    { all: [{ success: true }, { signal: "practice-ready" }] }
  ] }),
  route("audit"),
  instruction("direct", alternatives),
  // Both sides of the diamond retain their immediate parent even when the
  // practice path above their common ancestor disappears.
  route("shared", alternatives),
  route("examples", ["shared"]),
  route("scope", ["shared"]),
  instruction("nested", ["examples", "scope"])
]

const read = { tool: "Read", text: "read file README.md", call: "inspect" }
const helper = { tool: "Bash", text: "lint-anything review-session", call: "review" }
const steps: { event: Event; entry: boolean | undefined; source: Match["source"] }[] = [
  { event: { kind: "prompt", text: "Review the practice.", signals: ["practice-invited"] }, entry: true, source: "asked" },
  { event: { kind: "request", ...read }, entry: undefined, source: "asked" },
  { event: { kind: "result", ...read, success: false }, entry: false, source: "reused" },
  { event: { kind: "request", ...helper }, entry: false, source: "reused" },
  { event: { kind: "result", ...helper, success: true, signals: ["practice-ready"] }, entry: true, source: "asked" },
  { event: { kind: "stop", text: "Review complete." }, entry: false, source: "pruned" }
]

const ask: Ask = async (state, questions) => questions.map(({ instructions }) => {
  if (instructions.startsWith("Guard [practice]")) return state.includes(read.text) ? .5 : .01
  if (instructions.startsWith("Compatible [")) return .99
  if (/^Match \[(direct|nested)\]/.test(instructions)) {
    // A closed path must disappear from the question even when another
    // parent keeps the descendant reachable. The alternative alone scores no.
    if (state.includes(read.text) || state.includes(helper.text)) throw Error("Expected prompt-only evidence")
    if (!instructions.includes('"id":"audit"')) throw Error("Lost the alternative path")
    return instructions.includes('"id":"practice"') ? .99 : .01
  }
  throw Error("Unexpected question " + instructions)
})

const state: State = { events: [], seen: [], active: [] }
const incremental = { model: "offline", matches: new Map<string, number>() }
const rows = []
for (const { event, entry, source } of steps) {
  advance(state, { ...event })
  const full = await matches(rules, state.events, ask)
  const graph = new Map<string, Match>()
  const cached = await matches(rules, state.events, ask, { graph, incremental })
  for (const leaf of ["direct", "nested"]) {
    const actual = graph.get(leaf)?.source
    const ok = full.get("practice") === entry && full.get(leaf) === (entry === true) &&
      Bun.deepEquals(full, cached) && actual === source
    rows.push({ event: event.kind, operation: event.tool ?? "—", leaf, entry: entry ?? "uncertain",
      full: full.get(leaf), incremental: cached.get(leaf), source: actual, ok })
  }
}
console.table(rows)
if (rows.some(row => !row.ok)) throw Error("Full and incremental traversal must follow the surviving paths")
