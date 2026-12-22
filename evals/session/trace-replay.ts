// Rebuild a dashboard journal in memory from the recorded branch experiment.
// Verify against the actual provider digests, then compare using the same
// backend as the installed viewer. No keys or external requests.
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import { hash } from "../../session/rules.ts"
import { planRequests } from "../../src/decision-model.ts"
import { withTrace } from "../../src/trace-scope.ts"
import { replayModels, replayTrace, ReplayError } from "../../timeline/trace-replay.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
import type { Trial } from "./correction-live.ts"
import { jobs, rule } from "./correction-plan.ts"

if (Bun.argv.length > 2) throw Error("Run offline without arguments.")
const { data, subjects, make, branchDigest } = await import("./branch-live.ts")
const { model, url } = data.config
const key = hash(url + " " + model)
function check(cond: unknown, message: string): asserts cond {
  if (!cond) throw Error(message)
}

async function capture(i: number, arm: string) {
  const { events, rules } = make(i)
  const session = hash(subjects[i]!)
  const state: State = { events: [], active: [], seen: [] }
  const cache = arm === "E" ? { model: key, matches: new Map<string,number>() } : undefined
  const rows: TraceEvent[] = []
  for (const [prefix, event] of events.entries()) {
    const saved = data.rows.find(r => r.i === i && r.arm === arm && r.prefix === prefix)!
    const id = hash(session + prefix)
    advance(state, event)
    const row: TraceEvent = {
      id, session, at: prefix, ms: saved.ms, host: "codex", kind: event.kind, event, rules,
      title: event.text!, matched: saved.ids, sent: saved.sent, rulesTouched: saved.ids,
      guidance: 0, blocked: saved.block, learning: false, requests: 0, questions: 0,
      tokens: 0, unmetered: 0, cost: null, steps: [], prefix: structuredClone(state.events),
      revision: prefix + 1, incremental: !!cache, model: key
    }
    const got = await withTrace((name, fields) => {
      if (name === "fields") Object.assign(row, fields)
    }, () => assess({ host: "codex", session, event },
      { session, id, revision: prefix + 1, state, prior: [] }, rules, async (input, qs) => {
        const plan = planRequests(input, qs, { model, format: "gemini" })
        const b = saved.batches[row.steps.length]!
        check(b.digest === hash(JSON.stringify(plan.requests.map(r => r.body))), "Provider batch changed")
        row.steps.push({ kind: "assessment", state: input, at: prefix, questions: qs, scores: b.scores })
        row.questions += qs.length
        row.requests += b.requests
        row.tokens += b.tokens
        return b.scores.map(p => p ?? undefined)
      }, key, cache))
    check(branchDigest(got) === saved.digest && row.steps.length === saved.batches.length, "Outcome changed")
    row.sessionReply = got.reply
    row.decisions = got.decisions
    row.observations = got.observations
    rows.push(row)
  }
  return JSON.parse(JSON.stringify(rows)) as TraceEvent[]
}

const counts = { original: 0, offline: 0, full: 0, incremental: 0, reused: 0 }
for (let i = 0; i < subjects.length; i++) {
  for (const arm of ["D", "E"]) {
    const records = await capture(i, arm)
    counts.original += records.length
    for (const traversal of ["full","incremental"] as const) {
      const run = await replayTrace(records, { mode: "offline", traversal })
      check(!run.requests && !run.missing && run.events.length === records.length, "Incomplete offline replay")
      for (const item of run.events) {
        check(item.changed === false && item.candidate, "Replay parity " + item.id)
        check(item.graph?.length === 94, "Missing graph")
        check(item.graph.filter(n => n.source === "pruned").length === 30, "Lost pruning")
        counts.reused += item.graph.filter(n => n.source === "reused").length
        counts.offline++
      }
      counts[traversal] += run.questions
    }
  }
}

// The correction ledger also contains intercepted proposals, final-response
// continuations and linked resolutions. Every decision digest must match
// before it can contribute to the offline comparison.
const archive = await Bun.file(import.meta.dir + "/correction.json").json() as { model: string; rows: Trial[] }
const recovery = { events: 0, blocks: 0, resolutions: 0, thresholdChanges: 0 }
for (const trial of archive.rows) {
  const session = hash(trial.id)
  const rules = [rule(jobs.find(job => job.id === trial.id)!.c)]
  const state: State = { events: [], seen: [], active: [] }
  const records: TraceEvent[] = []
  const cache = { model: archive.model, matches: new Map<string,number>() }
  let batch = 0, followUp = false
  for (const [at, saved] of trial.steps.entries()) {
    const event = { ...saved.event }
    delete event.denied
    advance(state, event)
    const id = saved.id
    const row: TraceEvent = {
      id, session, at, ms: saved.ms, host: "claude", kind: event.kind, event: { ...event }, rules,
      title: event.text!, matched: [], sent: saved.disclosed ? [rules[0]!.id] : [], rulesTouched: [],
      guidance: 0, blocked: !!saved.reason, learning: false, requests: 0, questions: 0,
      tokens: 0, unmetered: 0, cost: null, steps: [], prefix: structuredClone(state.events),
      revision: at + 1, incremental: true, model: archive.model, followUp: event.kind === "stop" && followUp
    }
    const got = await assess({ host: "claude", session, event, followUp: row.followUp },
      { session, id, revision: at + 1, state, prior: [] }, rules, async (state, questions) => {
        const b = trial.batches[batch++]!
        check(b.key === hash(JSON.stringify([state, questions])), "Recovery batch changed")
        row.steps.push({ kind: "assessment", state, at, questions, scores: b.scores })
        return b.scores.map(p => p ?? undefined)
      }, archive.model, cache)
    check(got.reply.block === saved.reason && got.decisions[0]!.verdict === saved.verdict &&
      !!got.observations[0]?.resolves === saved.resolves, "Changed correction")
    if (event.kind === "stop" && saved.reason) followUp = true
    row.decisions = got.decisions
    row.sessionReply = got.reply
    records.push(row)
  }
  check(batch === trial.batches.length, "Unused recovery observations")
  const settings = { mode: "offline", traversal: "incremental" }
  const replayed = await replayTrace(records, settings)
  check(replayed.events.every(row => row.changed === false), "Recovery replay mismatch " + trial.id)
  recovery.events += records.length
  recovery.blocks += replayed.events.filter(r => r.candidate?.block).length
  recovery.resolutions += replayed.events.filter(r => r.candidate?.decisions.some(d => d.resolves)).length
  const strict = await replayTrace(records, { ...settings, verdict: 1 })
  recovery.thresholdChanges += strict.events.filter(r => r.changed).length
}
check(recovery.blocks > 0 && recovery.resolutions > 0 && recovery.thresholdChanges > 0, "No intervention coverage")

// Exercise confidence, changed evidence and hierarchy on the original five
// events. Fresh requests go only to a local endpoint with deterministic scores.
const records = await capture(0,"E")
const before = JSON.stringify(records)
const verify = records[0]!.rules!.find(r => r.id === "verify")!
const newRule = { ...verify, match: "The user lists the target clock module.", parents: ["clock"], evidence: ["prompt"] }
let sent = 0
const names = new Set<string>()
const loopback = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const { model, questions } = await req.json() as { model: string; questions: Record<string,{instructions:string}> }
    sent++
    names.add(model)
    if (model === "fixture-unavailable") return new Response(null, { status: 400 })
    const answers: Record<string,{noul:number}> = {}
    for (const [id,q] of Object.entries(questions)) {
      const yes = q.instructions.startsWith("Compatible") ||
        /^Match \[(clock|clock-1|zone|zone-30)\]/.test(q.instructions) ||
        q.instructions.startsWith("Match [verify]") && q.instructions.includes(newRule.match)
      answers[id] = { noul: model === "fixture-uncertain" ? .5 : yes ? .95 : .05 }
    }
    return Response.json({ answers, usage: { input_tokens: 100 } })
  }
})
try {
  for (const key of Object.keys(Bun.env)) if (key.startsWith("LINT_ANYTHING_")) delete Bun.env[key]
  Bun.env.LINT_ANYTHING_ENDPOINT = loopback.url.href
  Bun.env.LINT_ANYTHING_MODEL = "fixture-uncertain"
  Bun.env.LINT_ANYTHING_SECONDARY_ENDPOINT = loopback.url.href
  Bun.env.LINT_ANYTHING_SECONDARY_MODEL = "fixture-secondary"
  const settings = { mode: "offline", traversal: "incremental" }
  const live = { ...settings, mode: "live", model: "primary", consent: true }
  const models = await replayModels()
  check(models.primary === "fixture-uncertain" && models.secondary === "fixture-secondary", "Model lookup")
  // On Antigravity, the edit result can only schedule the new instruction.
  // The first confirmed channel emits it. A stale and a duplicate do not.
  const delayed = structuredClone(records)
  for (const row of delayed) row.host = "antigravity"
  const edit = delayed.at(-1)!
  const pending = edit.sessionReply
  edit.sessionReply = {}
  edit.sent = []
  for (const [i, channel] of [false, true, true].entries()) {
    delayed.push({ ...edit, id: hash("resume" + i), kind: "resume", event: undefined, decisions: undefined,
      steps: [{ kind: "resume", at: edit.at + i + 1, channel }], sessionReply: i === 1 ? pending : {},
      sent: i === 1 ? ["verify"] : [] })
  }
  const resumed = await replayTrace(delayed, settings)
  check(resumed.events.at(-3)?.candidate === undefined && resumed.events.at(-2)?.changed === false &&
    resumed.events.at(-1)?.changed === false && resumed.events[4]?.changed === false, "Delayed context replay")
  let rejected = 0
  for (const invalid of [{ ...live, consent: false }, { ...live, match: 0.2 }, { ...live, version: "not/a/model" },
    { ...live, edits: [{...verify, parents: ["verify"]}] }, { ...live, edits: [{...verify, parents: ["absent"]}] }]) {
    try { await replayTrace(records, invalid) } catch (e) {
      if (e instanceof ReplayError) rejected++
    }
  }
  check(rejected === 5 && !sent, "Invalid graph or request allowed")
  const changed = await replayTrace(records, { ...settings, edits: [newRule] })
  check(changed.missing > 0 && changed.events[0]?.changed === undefined, "Relabeled a changed batch")
  // Raising compatibility confidence changes the prompt disclosure. Later
  // peer batches can differ, so only the prompt has a guaranteed recording.
  const threshold = await replayTrace(records, { ...settings, match: .97 })
  check(threshold.events[0]?.changed && !threshold.events[0].missing, "No visible threshold change")
  const partial = structuredClone(records)
  partial[0]!.steps.shift()
  const gap = await replayTrace(partial, settings)
  check(gap.missing >= 3 && !gap.events.some(r => r.changed !== undefined), "Recovered from future decisions")
  check(sent === 0, "Offline network activity")
  const fresh = await replayTrace(records, { ...live, version: "fixture-2", edits: [newRule] })
  check(fresh.requests === sent && fresh.inputTokens === sent * 100 && !fresh.missing, "Lost usage")
  check(names.size === 1 && names.has("fixture-2"), "Wrong model")
  check(fresh.events[0]?.candidate?.sent.includes("verify") && !fresh.events[4]?.candidate?.sent.includes("verify"),
    "Edited rule disclosed at the wrong event")
  check(fresh.events.every(r => r.changed !== undefined && r.asks.length === r.models.length), "Missing replay details")
  const unavailable = await replayTrace(records.slice(0,1), { ...live, version: "fixture-unavailable" })
  check(unavailable.missing && unavailable.requests === unavailable.unmetered &&
    unavailable.events[0]?.changed === undefined, "Failed request counted as a verdict")
  // Three match requests per prompt and a single compatibility review.
  // Keep enough events to cross the cap even after that review is reused.
  const repeated = Array.from({ length: 180 }, (_, i) => ({ ...records[0]!, id: hash("prompt-" + i) }))
  const capped = await replayTrace(repeated, { ...live, version: "fixture" })
  check(capped.requests === 512 && capped.events[0]?.changed === false &&
    capped.events.at(-1)?.changed === undefined, "Live request cap lost earlier evidence")
  const cascade = await replayTrace(records.slice(0,1), { ...live, model: "configured" })
  check(cascade.requests && cascade.events[0]?.models.every(m => m.providers.length === 2) &&
    names.has("fixture-secondary"), "Missing secondary model decision")
  check(before === JSON.stringify(records), "Replay changed its input")
  console.log({ ...counts, recovery, rejected, thresholdChanges: threshold.events.filter(r => r.changed).length,
    thresholdUnknown: threshold.events.filter(r => r.changed === undefined).length,
    editedMissing: changed.missing, freshRequests: fresh.requests, freshChanges: fresh.events.filter(r => r.changed).length,
    unavailable: unavailable.unmetered, resumed: resumed.events.at(-2)?.candidate?.sent,
    capped: capped.requests, cascade: cascade.requests })
} finally {
  loopback.stop(true)
}
