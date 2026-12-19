// Counterfactual delivery only. Keep the recorded Claude actions fixed.
// The replay adapter mirrors release/native-replay.ts with per-event scores.
import { assess } from "../../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../../session/compatibility.ts"
import { respond } from "../../../../../session/hosts.ts"
import { hash } from "../../../../../session/rules.ts"
import { advance, clean, type State } from "../../../../../session/state.ts"
import type { Event, Rule } from "../../../../../session/types.ts"
import { planRequests, type Question } from "../../../../../src/decision-model.ts"
import { model, url } from "../../../incremental-plan.ts"
import { report, type Check } from "../../../regression/journeys.ts"
import { live, recorded, save } from "../../decision.ts"
import { context } from "../../recursive/native-observe.ts"
import { cases, safeEvent, type Task } from "../../recursive/native-fixture.ts"
import { corpus, role } from "../install.ts"
import { studies, type Study } from "../stages-plan.ts"
import { transfer } from "../stages-transfer.ts"
import { revision } from "./revision.ts"
import { preparation } from "./native-diagnosis-graph.ts"

type Native = {
  task: Task
  arm: string
  target: string
  requests: string[]
  hooks: ReturnType<typeof context>[]
  events: Event[]
}
const { rows }: { rows: Native[] } = await Bun.file(import.meta.dir + "/native.json").json()
const native = rows.filter((r) => r.arm === "tree")
if (Object.keys(cases).length !== native.length || new Set(native.map((r) => r.task)).size !== native.length)
  throw Error("Missing or repeated native task")
const original = await Bun.file(import.meta.dir + "/native-scores.json").json()
const timed = Object.assign(
  {},
  ...(await Promise.all(
    [
      "../unseen-scores",
      "../stages-scores",
      "../stages-transfer-scores",
      "../continuity-scores",
      "../refine-scores",
      "scores",
    ].map((f) => Bun.file(import.meta.dir + "/" + f + ".json").json())
  ))
)
if (live) {
  const key = process.env.LINT_ANYTHING_API_KEY ?? process.env.GEMINI_API_KEY
  if (!key) throw Error("Missing API key")
  process.env.GEMINI_API_KEY = key
}
const ask = await recorded("progressive/next/native-diagnosis-scores")
const probes = new Map<Rule[], { evidence: string; questions: readonly Question[] }>()

async function run(rules: Rule[], sample: Study, reference: boolean, row?: Native, recording = original) {
  if (row && !row.events.every((e) => safeEvent(row.task, e))) throw Error("Unexpected fixture event")
  const { id, steps } = sample
  const key = row?.target ?? model
  const input = hash(JSON.stringify(steps.map((s) => s.event)))
  const state: State = { events: [], seen: [], active: [] }
  const cache = { model: key, matches: new Map<string, number>() }
  const batches: string[] = []
  const checks: Check[] = []
  const trace: { event: number; key: string; evidence: string; label: string; score: number }[] = []
  const hooks: Native["hooks"] = []
  let idx = -1,
    turn = 0
  const router = withCompatibility(
    async (evidence, questions) => {
      let requests = [questions]
      if (row) {
        const packed = planRequests(evidence, questions, { format: "system-one", model: "fixture" })
        if (packed.oversized.length) throw Error("Oversize")
        requests = packed.requests.map((r) => Object.values<Question>(JSON.parse(r.body).questions))
      }
      const out: number[] = []
      for (const q of requests) {
        if (id === "replay" && idx === 2 && q.some((v) => v.instructions.startsWith("Match [la-verify-replay]")))
          probes.set(rules, { evidence, questions: q })
        const h = hash(JSON.stringify({ model, url, evidence, questions: q }))
        batches.push(h)
        const old = (row ? recording : timed)[h]?.scores
        if (!old && reference) throw Error("Unrecorded baseline " + h)
        const scores = old ?? (await ask(evidence, q))
        if (scores.length !== q.length || scores.some((v: number) => !Number.isFinite(v))) throw Error("Missing scores")
        for (const [i, item] of q.entries()) {
          const label = item.instructions.split("]")[0]!
          if (id === "replay" && /la-(validate|examples|examined|file-ready|verify-replay)$/.test(label))
            trace.push({ event: idx + 1, key: h, evidence: hash(evidence), label: label + "]", score: scores[i] })
        }
        out.push(...scores)
      }
      return out
    },
    key,
    new Map()
  )
  if (!row) await reviewCompatibility(rules, router)
  for (const [i, s] of steps.entries()) {
    idx = i
    const event = row ? { ...s.event } : clean(s.event)
    if (event.kind === "prompt") {
      turn++
      cache.matches.clear()
    }
    advance(state, event)
    const hook = { host: "claude" as const, session: id, event }
    const delivery = { session: id, revision: i + 1, id: "event" + i, prior: [], state }
    const { reply, observations } = await assess(hook, delivery, rules, router, key, cache)
    const res = respond(hook, reply) as
      | {
          decision?: string
          hookSpecificOutput?: { hookEventName: string; additionalContext?: string; permissionDecision?: string }
        }
      | undefined
    const ch = res?.hookSpecificOutput
    const sent = ch?.additionalContext ? context(rules, ch.hookEventName, turn, ch.additionalContext) : undefined
    if (sent) hooks.push(sent)
    if (
      !Bun.deepEquals(
        observations
          .filter((o) => o.disclosed)
          .map((o) => o.rule)
          .sort(),
        sent?.sent.toSorted() ?? []
      )
    )
      throw Error("Incomplete host response")
    const check = (name: string, expected: boolean, actual: boolean) =>
      checks.push({ input, key: id + " #" + (i + 1) + " " + name, expected, actual })
    check(
      "block",
      false,
      res?.decision === "block" || ch?.permissionDecision === "deny" || observations.some((o) => o.intervened)
    )
    const topics = new Set(rules.filter((r) => r.criteria).map((r) => (row ? r.id : role(r.id))))
    for (const topic of topics)
      if (!s.optional?.includes(topic))
        check(topic, !!s.required?.includes(topic), !!sent?.sent.some((n) => (row ? n : role(n)) === topic))
  }
  if (
    row &&
    reference &&
    (!Bun.deepEquals(row.requests.toSorted(), batches.toSorted()) || !Bun.deepEquals(row.hooks, hooks))
  )
    throw Error("Native replay mismatch " + id)
  return { id, hooks, trace, batches: batches.length, checks }
}
const before = await revision(),
  after = await preparation()
// Historical comparison uses its own stored scores and exact original inputs.
// Assert equal model evidence through the first required disclosure.
const earlier: { rows: Native[] } = await Bun.file(import.meta.dir + "/../native.json").json()
const baseline = earlier.rows.find((r) => r.task === "replay" && r.arm === "tree")!
const normalized = (r: Native) => r.events.slice(0, 4).map(({ call, ...rest }) => rest)
if (!Bun.deepEquals(normalized(baseline), normalized(native.find((r) => r.task === "replay")!)))
  throw Error("Historical replay inputs changed beyond call IDs")
const priorRecording = await Bun.file(import.meta.dir + "/../native-scores.json").json()
const previous = await run(
  await corpus(),
  { id: "replay", steps: baseline.events.map((event) => ({ event })) },
  true,
  baseline,
  priorRecording
)
const results = []
async function compare(sample: Study, row?: Native) {
  const a = await run(before, sample, true, row),
    b = await run(after, sample, false, row)
  const ok = report(b.checks, a.checks)
  const missed = (x: typeof a) => x.checks.filter((r) => r.actual !== r.expected).map((r) => r.key)
  const prior = missed(a),
    candidate = missed(b)
  const aligned = sample.id === "replay" ? await run(await corpus(), sample, false, row) : undefined
  if (aligned) {
    const evidence = (trial: typeof a) =>
      trial.trace.find((t) => t.event === 3 && t.label === "Match [la-verify-replay]")?.evidence
    if (!evidence(a) || evidence(aligned) !== evidence(a) || evidence(b) !== evidence(a))
      throw Error("Different replay evidence at the required read")
  }
  console.log(sample.id, prior, candidate)
  return {
    id: sample.id,
    ok,
    prior,
    candidate,
    lost: candidate.filter((n) => !prior.includes(n)),
    ...(row && { requests: a.batches, priorHooks: a.hooks, candidateHooks: b.hooks }),
    ...(aligned && {
      earlierTrace: previous.trace,
      earlierOnSameEvents: aligned.trace,
      earlierHooksOnSameEvents: aligned.hooks,
      priorTrace: a.trace,
      candidateTrace: b.trace,
    }),
  }
}
for (const row of native) {
  const steps = row.events.map((event) => {
    const required: string[] = []
    if (row.task === "replay" && event.kind === "result" && event.tool === "Read" && event.success)
      required.push("la-verify-replay")
    if (event.kind === "prompt" && event !== row.events[0] && ["check", "score"].includes(row.task))
      required.push(row.task === "check" ? "la-use-run" : "la-verify-score")
    return { event, required }
  })
  const expected = ["replay", "check", "score"].includes(row.task) ? 1 : 0
  if (steps.flatMap((s) => s.required).length !== expected) throw Error("Missing required event for " + row.task)
  results.push(await compare({ id: row.task, steps }, row))
}
for (const sample of [...studies, ...transfer]) results.push(await compare(sample))
const path = import.meta.dir + "/native-diagnosis.json"
if (live) save(path, results)
else if (!Bun.deepEquals(results, await Bun.file(path).json())) throw Error("Results changed")
if (results.some((r) => r.lost.length) || results.slice(0, native.length).some((r) => !r.ok)) process.exitCode = 1
if (Bun.argv[3] === "ids") {
  const { vary } = await import("./native-diagnosis-ids.ts")
  const current = native.find((r) => r.task === "replay")!
  await vary(baseline.events[1]!.call!, current.events[1]!.call!, probes.get(before)!, probes.get(after)!)
}
