import { Schema } from "effect"
import { incomplete, matches } from "../session/engine.ts"
import { fingerprint, Suite, verifyEvents } from "../session/learning-store.ts"
import type { Ask } from "../session/model.ts"
import { screened } from "../session/privacy.ts"
import { projectRoot, selectorId, validate } from "../session/rules.ts"
import { advance, clean, type State } from "../session/state.ts"
import type { Rule } from "../session/types.ts"

export const matchesFile = (name: string) => `.lint-anything/examples/${name}.matches.json`
export const hasSavedMatches = () => !new Bun.Glob(matchesFile("**/*")).scanSync({ dot: true }).next().done
const Example = Schema.Struct({ events: Suite.value.fields.events, applicable: Schema.Boolean })
const Examples = Schema.Array(Example)
type Suites = Map<string, typeof Examples.Type>

// A selector has one eligibility decision at Stop. Use the same event schema,
// call associations and privacy checks as the prefix-labeled session suites.
export function selectorCases(...sources: (string | undefined)[]) {
  const distinct = new Map<string, typeof Example.Type>()
  for (const source of sources) {
    if (source === undefined) continue
    let cases: typeof Examples.Type
    try {
      cases = Schema.decodeUnknownSync(Examples)(JSON.parse(source), { onExcessProperty: "error" })
    } catch {
      throw new Error("Use an array of events and boolean applicable labels in matches.json")
    }
    for (const example of cases) {
      const { events, applicable } = example
      verifyEvents(events)
      if (events.at(-1)?.kind !== "stop" || events.some(e => e.incomplete ||
        (e.kind === "prompt" && !e.text) || [e.tool, e.text].some(t => t !== undefined && !screened(t, 500))))
        throw new Error("Use screened synthetic sessions with a prompt and a complete final reply in matches.json")
      const state: State = { events: [], seen: [], active: [] }
      for (const event of events) advance(state, clean(event))
      if (state.events.length !== events.length || incomplete(state.events))
        throw new Error("Incomplete session in matches.json")
      const key = fingerprint(example)
      if (distinct.has(key) && distinct.get(key)!.applicable !== applicable)
        throw new Error("Conflicting applicability labels in matches.json")
      distinct.set(key, example)
    }
  }
  return [...distinct.values()]
}

export function matchExamples(...sources: (string | undefined)[]) {
  const cases = selectorCases(...sources)
  if (!cases.some(c => c.applicable) || !cases.some(c => !c.applicable))
    throw new Error("Include a matching and a nonmatching session in matches.json")
  return cases
}

export function reviewEvidence(ask: Ask): Ask {
  const checked: Ask = async (state, questions) => {
    const answers = await ask(state, questions)
    if (answers.length !== questions.length || answers.includes(undefined)) throw new Error("Unavailable review evidence")
    return answers
  }
  checked.model = ask.model
  return checked
}

// A new sibling can change compatibility or a whole batch of questions,
// even when the parent of a particular selector is unchanged.
export async function savedMatches(graph: Rule[], snapshot: (file: string) => Promise<string | undefined>, draft?: string) {
  const suites: Suites = new Map()
  for (const { project, parents } of graph) {
    if (!project || project === draft || parents?.includes(projectRoot)) continue
    const data = await snapshot(matchesFile(project))
    if (data !== undefined) suites.set(project, matchExamples(data))
  }
  return suites
}

// Only the routing graph crosses this boundary. No selector or example
// command can be executed while reviewing a change to a session parent.
export async function replayMatches(graph: Rule[], suites: Suites,
  ask: Ask, report: string[], label: string) {
  if (!suites.size) return
  const versions = validate(graph)
  // Share one traversal across all labels on an identical visible sequence.
  const groups = new Map<string, { example: typeof Example.Type, expected: Map<string, boolean> }>()
  for (const [name, cases] of suites) for (const example of cases) {
    const key = JSON.stringify(example.events)
    if (!groups.has(key)) groups.set(key, { example, expected: new Map() })
    groups.get(key)!.expected.set(name, example.applicable)
  }
  const tasks = [...groups.values()]
  for (let i = 0; i < tasks.length; i += 4) {
    const batch = tasks.slice(i, i + 4)
    const decisions = await Promise.all(batch.map(({ example }) => matches(graph, example.events.map(clean), ask, {}, versions)))
    for (const [index, { example, expected }] of batch.entries()) for (const [name, applicable] of expected) {
      const id = selectorId(name)
      const observed = decisions[index]!.get(id)
      report.push([label, id, fingerprint(example), applicable, observed ?? "uncertain"].join(" | "))
      if (observed !== applicable) throw new Error("Unverified selector applicability for " + name)
    }
  }
}
