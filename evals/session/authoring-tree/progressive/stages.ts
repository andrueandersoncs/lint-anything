// Progressive disclosure on ordered synthetic evidence, separate from learning,
// authority, execution and Stop. See stages.md for the frozen scoring policy.
import { assess, header } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash } from "../../../../session/rules.ts"
import { advance, clean, type State } from "../../../../session/state.ts"
import type { Rule } from "../../../../session/types.ts"
import { model, random } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus as release } from "../release/install.ts"
import { corpus, role } from "./install.ts"
import { studies as development } from "./stages-plan.ts"

const heldOut = Bun.argv[3] === "transfer"
const studies = heldOut ? (await import("./stages-transfer.ts")).transfer : development
const prefix = heldOut ? "stages-transfer" : "stages"

type Study = typeof studies[number]
const graphs = { release: await release(), candidate: await corpus() }
type Arm = keyof typeof graphs
const arms = Object.keys(graphs) as Arm[]
const prepare = "la-session-prepare"
const review = "la-session-review"
const roles = (rules: Rule[]) => new Set(rules.filter(r => r.body).map(r => role(r.id)))
const original = roles(graphs.release)
original.add(prepare)
for (const name of original) if (!roles(graphs.candidate).has(name)) throw Error("Missing role " + name)
for (const { id, steps } of studies) {
  const labels = steps.flatMap(s => [...s.required ?? [], ...s.optional ?? []])
  if (labels.some(r => !original.has(r)) || new Set(labels).size !== labels.length)
    throw Error("Expected known, single-use roles in " + id)
}

// Only one first disclosure per role per study. A narrower child has its
// own recorded ID but cannot inflate coverage. A new prompt ends the old task.
function scorer({ steps }: Study) {
  const first = new Map<string, number>()
  const required = steps.flatMap(s => s.required ?? [])
  const normalize = (id: string) => {
    const r = role(id)
    return r === review && required.includes(prepare) ? prepare : r
  }
  function count(id: string, at: number) {
    const r = normalize(id)
    if (first.has(r)) return "repeated"
    first.set(r, at)
    const due = steps.findIndex(s => s.required?.includes(r) || s.optional?.includes(r))
    if (due < 0) return "unrelated"
    if (at < due) return "premature"
    if (at > due) return steps.slice(due + 1, at + 1).some(s => s.event.kind === "prompt") ? "stale" : "late"
    return required.includes(r) ? "onTime" : "optional"
  }
  return {
    disclosure: (id: string, at: number) => ({ id, role: normalize(id), timing: count(id, at) } as const),
    absent: () => required.filter(r => !first.has(r))
  }
}

const ask = await recorded("progressive/" + prefix + "-scores")
async function run(arm: Arm, study: Study) {
  const rules = graphs[arm]
  const state: State = { events: [], active: [], seen: [] }
  const incremental = { model, matches: new Map<string, number>() }
  const router = withCompatibility(ask, model, new Map())
  const approved = await reviewCompatibility(rules, router)
  const session = hash(study.id)
  const grade = scorer(study)
  const rows = []
  for (const [i, step] of study.steps.entries()) {
    const event = clean(step.event)
    const hook = { event, host: "claude" as const, session }
    if (event.kind === "prompt") incremental.matches.clear()
    advance(state, event)
    if (event.incomplete) throw Error("Broken evidence " + study.id)
    const { observations, reply, decisions } = await assess(hook,
      { session, id: hash(session + i), revision: i + 1, state, prior: [] }, rules, router, model, incremental)
    const sent = observations.filter(o => o.disclosed).map(o => o.rule)
    const bodies = sent.map(id => rules.find(r => r.id === id)!.body)
    const output = respond(hook, reply) as { hookSpecificOutput?: { additionalContext?: string } } | undefined
    const text = output?.hookSpecificOutput?.additionalContext ?? ""
    if (reply.block || text !== (sent.length ? header + bodies.join("\n") : ""))
      throw Error("Unexpected response " + study.id + " event " + (i + 1))
    const delivered = sent.map(id => grade.disclosure(id, i))
    const missing = (step.required ?? []).filter(r => !delivered.some(d => d.role === r && d.timing === "onTime"))
    rows.push({ event: i + 1, kind: event.kind, matched: decisions.filter(d => d.applicable).map(d => d.id),
      delivered, missing, characters: text.length })
  }
  return { id: study.id, arm, approved, absent: grade.absent(), rows }
}

// Stagger paired runs. Keep each arm's prefix order and compatibility map
// isolated. Shared score recordings are keyed on exact evidence and questions.
const draw = random(18541)
const trials: Awaited<ReturnType<typeof run>>[] = []
for (let i = 0; i < studies.length; i += 3) {
  const group = studies.slice(i, i + 3).map(study => ({ study, first: draw(2) }))
  for (const offset of [0, 1]) {
    trials.push(...await Promise.all(group.map(({ study, first }) => run(arms[first ^ offset]!, study))))
  }
}

function summarize(arm: Arm) {
  const paths = trials.filter(t => t.arm === arm)
  const rows = paths.flatMap(t => t.rows)
  const deliveries = rows.flatMap(r => r.delivered)
  const totals = { onTime: 0, optional: 0, premature: 0, late: 0, stale: 0, unrelated: 0, repeated: 0 }
  for (const d of deliveries) totals[d.timing]++
  const controls = paths.filter(t => !studies.find(s => s.id === t.id)!.steps.some(s => s.required?.length))
  const required = studies.flatMap(s => s.steps.flatMap(e => e.required ?? [])).length
  const absent = paths.flatMap(t => t.absent).length
  const extra = deliveries.length - totals.onTime - totals.optional
  return {
    events: rows.length, required, ...totals, absent, extra,
    complete: paths.filter(t => t.rows.every(r => !r.missing.length && r.delivered.every(d =>
      d.timing === "onTime" || d.timing === "optional"))).length,
    paths: paths.length, controls: controls.length, noisy: controls.filter(t => t.rows.some(r => r.delivered.length)).length,
    characters: rows.reduce((sum, r) => sum + r.characters, 0),
    pass: totals.onTime === required && !extra
  }
}
const summary = { release: summarize("release"), candidate: summarize("candidate") }
const report = { model, digest: hash(JSON.stringify({ studies, graphs })), summary, trials }
const path = import.meta.dir + "/" + prefix + "-results.json"
if (live) save(path, report)
else if (!Bun.deepEquals(report, await Bun.file(path).json())) throw Error("Stage results changed")
console.table(summary)
