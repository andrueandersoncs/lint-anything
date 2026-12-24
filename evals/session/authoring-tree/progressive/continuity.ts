// Standalone diagnostic. Neither variant is installed or written to the graph.
import { assess, header } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import type { Ask } from "../../../../session/model.ts"
import { hash, parseRule, serialize, validate } from "../../../../session/rules.ts"
import { advance, clean, type State } from "../../../../session/state.ts"
import type { EntryCondition, Rule } from "../../../../session/types.ts"
import { model, url, random } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus } from "./install.ts"
import { studies, type Study } from "./stages-plan.ts"
import { transfer } from "./stages-transfer.ts"
import { checks, prepare } from "./continuity-plan.ts"

const base = await corpus()
const signals = new Map<string, EntryCondition>()
for (const r of base) {
  if (!r.body && !r.match && r.when && "any" in r.when && r.when.any.every(g => "signal" in g))
    signals.set(r.id, r.when)
}
function variant(sibling: boolean) {
  const rules: Rule[] = []
  for (const original of base) {
    const r = structuredClone(original)
    const now = signals.get(r.id)
    if (now) {
      const stop: EntryCondition = { all: [{ event: "stop" }, { after: now }] }
      if (sibling) rules.push({ ...r, id: r.id + "-stop", when: stop })
      else r.when = { any: [now, stop] }
    }
    if (sibling && r.parents) r.parents = r.parents.flatMap(p => signals.has(p) ? [p, p + "-stop"] : [p])
    rules.push(r)
  }
  const parsed = rules.map(r => parseRule(r.id, serialize(r))).sort((a,b) => a.id + ".md" < b.id + ".md" ? -1 : 1)
  validate(parsed)
  return parsed
}
const graphs = { base, combined: variant(false), sibling: variant(true) }
const arms = ["base", "combined", "sibling"] as const
type Arm = typeof arms[number]
const path = (name: string) => import.meta.dir + "/" + name + ".json"
const fresh = await recorded("progressive/continuity-scores")

// Keep the original per-set cache separate and read-only. Even a small change
// to a parent guard can change the full path included in a child's question.
type Cache = Record<string, { scores: number[] }>
async function trial({ id, steps }: Study, arm: Arm, prior: Cache = {}, target?: string) {
  const rules = graphs[arm]
  const state: State = { active: [], seen: [], events: [] }
  const session = hash(id)
  const incremental = { model, matches: new Map<string, number>() }
  const stopScores: Record<string, number | undefined> = {}
  const ask: Ask = async (evidence, questions) => {
    const old = prior[hash(JSON.stringify({ model, url, evidence, questions }))]
    if (!target && arm === "base" && !old) throw Error("Baseline decision unavailable")
    const scores = old ? old.scores : await fresh(evidence, questions)
    if (target && state.events.at(-1)?.kind === "stop") questions.forEach((q, i) => {
      const label = q.instructions.split(" ")
      if (label[1] === "[" + target + "]") stopScores[label[0]!] = scores[i]
    })
    return scores
  }
  const router = withCompatibility(ask, model, new Map())
  await reviewCompatibility(rules, router)
  const deliveries: string[][] = []
  for (const [i, step] of steps.entries()) {
    const event = clean(step.event)
    if (event.kind === "prompt") incremental.matches.clear()
    advance(state, event)
    if (event.incomplete) throw Error("Incomplete prefix " + id)
    const hook = { session, event, host: "claude" as const }
    const { reply, observations, decisions } = await assess(hook,
      { session, state, prior: [], revision: i+1, id: hash(session + i) }, rules, router, model, incremental)
    const host = respond(hook, reply) as { hookSpecificOutput?: { additionalContext?: string }, decision?: string, reason?: string } | undefined
    const sent = observations.filter(o => o.disclosed).map(o => o.rule)
    const bodies = sent.map(name => rules.find(r => r.id === name)!.body)
    if ((host?.hookSpecificOutput?.additionalContext ?? "") !== (sent.length ? header + bodies.join("\n") : ""))
      throw Error("Unexpected host guidance " + id)
    deliveries.push(sent)
    if (event.kind === "stop") {
      const result = decisions.find(d => d.id === target)!
      const blocks = observations.filter(o => o.intervened).map(o => o.rule)
      if ((host?.decision === "block") !== !!blocks.length || blocks.some(name =>
        !host?.reason?.includes(rules.find(r => r.id === name)!.body))) throw Error("Unexpected Stop response " + id)
      return { deliveries, stop: { applicable: result.applicable ?? null, verdict: result.verdict, blocks, stopScores } }
    }
    if (reply.block) throw Error("Unexpected proposal denial " + id)
  }
  return { deliveries }
}

const draw = random(61681)
async function paired<T>(run: (arm: Arm) => Promise<T>) {
  const start = draw(3)
  const rows = {} as Record<Arm, T>
  for (let i = 0; i < 3; i++) {
    const arm = arms[(i + start) % 3]!
    rows[arm] = await run(arm)
  }
  return rows
}
async function batches<T,U>(items: T[], fn: (item: T) => Promise<U>) {
  const out: U[] = []
  for (let i = 0; i < items.length; i += 3) out.push(...await Promise.all(items.slice(i,i+3).map(fn)))
  return out
}
const results = await batches(checks, async c => {
  const { id, target, expected } = c
  const observations = await paired(async arm => {
    const { deliveries, stop } = await trial(c, arm, {}, target)
    if (!stop) throw Error("No Stop " + id)
    const preparation = c.steps.every(({ event }, i) => deliveries[i]!.includes(prepare) ===
      (!!event.signals?.includes("practice-ready") && id !== "waived"))
    const correct = stop.verdict === expected && stop.applicable === (expected !== "inapplicable") &&
      Bun.deepEquals(stop.blocks, expected === "violation" ? [target] : [])
    return { deliveries, ...stop, preparation, correct }
  })
  return { id, target, expected, observations }
})
console.table(results.map(r => ({ id: r.id, expected: r.expected, ...Object.fromEntries(
  arms.map(arm => [arm, r.observations[arm].verdict])) })))

type Previous = { arm: string, id: string, rows: { delivered: { id: string }[] }[] }
const retention = []
for (const [prefix, traces] of [["stages", studies], ["stages-transfer", transfer]] as const) {
  const prior: Cache = await Bun.file(path(prefix + "-scores")).json()
  const { trials }: { trials: Previous[] } = await Bun.file(path(prefix + "-results")).json()
  const rows = await batches(traces, async c => {
    const expected = trials.find(t => t.arm === "candidate" && t.id === c.id)!.rows.map(r => r.delivered.map(d => d.id))
    const actual = await paired(async arm => (await trial(c, arm, prior)).deliveries)
    if (!Bun.deepEquals(actual.base, expected)) throw Error("Baseline changed " + c.id)
    return expected.flatMap((sent, i) => arms.flatMap(arm => Bun.deepEquals(sent, actual[arm][i]) ? [] :
      [{ id: c.id, event: i+1, arm, sent, observed: actual[arm][i] }]))
  })
  retention.push({ prefix, events: traces.flatMap(t => t.steps).length, changes: rows.flat() })
}
console.log(retention)
const report = { model, digest: hash(JSON.stringify({ graphs, studies, transfer, checks })),
  signals: [...signals.keys()], retention, results }
const file = path("continuity-results")
if (live) save(file, report)
else if (!Bun.deepEquals(report, await Bun.file(file).json())) throw Error("Continuity outcomes changed")
