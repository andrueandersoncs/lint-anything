// The only inputs to a comparison are captured session events and the user's
// proposed edits. No transcript, selector, prompt hook, feedback detector,
// answer cache, rule writer or impact counter runs during a replay.
import { Effect, Option, Result } from "effect"
import { incomplete, type Options } from "../session/engine.ts"
import type { Ask } from "../session/model.ts"
import { hash, projectRoot, validate } from "../session/rules.ts"
import { assess, header } from "../session/runtime.ts"
import { advance, consumePending, type State } from "../session/state.ts"
import type { Decision, Reply, Rule } from "../session/types.ts"
import {
  configuredModel, configuredSecondaryTarget, configuredTarget, DecisionModel, endpointTarget,
  planRequests, type Question, type Target
} from "../src/decision-model.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import { withTrace } from "../src/trace-scope.ts"
import type { TraceEvent } from "./trace-types.ts"

export class ReplayError extends Error {}
class RequestLimit extends Error {}

// The client can choose a configured model or pair, never an arbitrary
// endpoint. Listing model names works offline and needs no credentials.
export async function replayModels() {
  try {
    const primary = (await Effect.runPromise(configuredModel)).name
    const secondary = Bun.env.LINT_ANYTHING_SECONDARY_MODEL
    return secondary ? { configured: primary + "+" + secondary, primary, secondary } : { configured: primary }
  } catch {
    return { unavailable: "Check the project's decision model configuration." }
  }
}

type ModelChoice = "primary" | "secondary" | "configured"
async function resolveModels(choice: ModelChoice, version?: string) {
  try {
    const primary = choice === "secondary" ? undefined : await Effect.runPromise(configuredTarget)
    const secondary = choice === "primary" ? undefined : Option.getOrUndefined(await Effect.runPromise(configuredSecondaryTarget))
    if (primary && secondary && primary.cacheKey === secondary.cacheKey) throw Error()
    if (!primary && !secondary) throw Error()
    const targets = [primary, secondary].filter((v): v is Target => !!v)
    if (!version) return targets
    if (targets.length !== 1) throw new ReplayError("Select one model before changing its version.")
    const target = targets[0]!
    // Only the model field in the request body may change. Workers AI
    // selects a model by URL path, so it requires a configured target.
    if (target.cacheKey === target.model)
      throw new ReplayError("Choose a configured endpoint to override the model name. Workers AI selects by URL.")
    return [endpointTarget({ model: version, url: target.url, token: target.token })]
  } catch (e) {
    if (e instanceof ReplayError) throw e
    throw new ReplayError("The selected model is unavailable. Check its configuration and credentials.")
  }
}

function confidence(value: unknown = 0.8) {
  if (typeof value !== "number" || !(value > 0.5 && value <= 1))
    throw new ReplayError("Choose a confidence threshold above 0.5 and at most 1.")
  return value
}

function prepare(records: TraceEvent[], input: unknown) {
  if (!input || typeof input !== "object") throw new ReplayError("Missing replay settings.")
  const { mode, consent, model = "configured", traversal, match, verdict, edits = [], version = "" } =
    input as Record<string, unknown>
  if (mode !== "offline" && mode !== "live" || mode === "live" && consent !== true)
    throw new ReplayError("Confirm before sending this session for new decisions.")
  if (model !== "configured" && model !== "primary" && model !== "secondary" ||
      traversal !== "incremental" && traversal !== "full") throw new ReplayError("Invalid model or traversal.")
  if (typeof version !== "string" || version && (mode !== "live" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(version)))
    throw new ReplayError("Choose a model name with letters, digits, periods, underscores and hyphens only.")
  const thresholds = { match: confidence(match), verdict: confidence(verdict) }
  const first = records[0]
  if (!first || records.some(r => r.session !== first.session || r.host !== first.host) ||
      !records.some(r => r.event && r.rules?.length && r.decisions))
    throw new ReplayError("Replay needs a captured session with at least one rule assessment.")
  const ids = new Set(records.flatMap(r => r.rules?.map(v => v.id) ?? []))
  if (!Array.isArray(edits)) throw new ReplayError("Invalid rule edits.")
  const replacements = new Map<string, Rule>()
  for (const rule of edits) {
    if (!rule || !ids.has(rule.id) || replacements.has(rule.id) ||
        Object.keys(rule).some(k => !["id","match","body","parents","conflicts","evidence","criteria","project"].includes(k)))
      throw new ReplayError("Edit each recorded rule at most once, keeping its original ID.")
    replacements.set(rule.id, rule)
  }
  // Check *all* graph revisions before any live request. Editing a parent
  // cannot silently insert a new node into an older version of the graph.
  const graphs = new Map<string, Rule[]>()
  for (const record of records) {
    if (!record.rules) continue
    const rules = record.rules.map(rule => {
      const edit = replacements.get(rule.id)
      if (edit && edit.project !== rule.project) throw new ReplayError("Cannot change a selector binding in replay.")
      if (edit?.project && (rule.match || rule.parents?.length) && !edit.match && !edit.parents?.length)
        throw new ReplayError("Choose a match condition or a parent for this selector.")
      if (edit?.project && edit.parents?.includes(projectRoot) && (edit.match || edit.parents.length > 1))
        throw new ReplayError("Use the default project work condition alone or replace it with a custom path.")
      return edit ?? rule
    })
    try { validate(rules) }
    catch { throw new ReplayError("Invalid session rule, missing parent, conflict or cycle in a captured graph.") }
    graphs.set(record.id, rules)
  }
  return { live: mode === "live", model: model as ModelChoice, version, incremental: traversal === "incremental", thresholds, graphs }
}

interface Outcome {
  matched: string[]
  sent: string[]
  guidance: string
  block: string
  decisions: Decision[]
}

function outcome(decisions: Decision[], sent: string[], reply?: Reply): Outcome {
  // Selector results describe the actual checkout at that time. Compare
  // reachability only. Never guess a file verdict or execute a command.
  return { decisions: decisions.map(d => d.project && d.applicable ? { id:d.id, project:d.project,
    applicable:true, verdict:"inconclusive" } : d),
    matched: decisions.filter(d => d.applicable && !d.project).map(d => d.id),
    sent, guidance: reply?.guidance ?? "", block: reply?.block ?? "" }
}

type Thresholds = NonNullable<Options["thresholds"]>
interface Batch {
  source: "session"
  thresholds: Thresholds
  state: string
  questions: readonly Question[]
  scores: (number | null)[]
  status: "recorded" | "live" | "missing" | "failed"
  ms: number
}
interface Comparison {
  id: string
  original: Outcome
  candidate?: Outcome
  changed?: boolean
  missing: number
  notes: string[]
  graph?: TraceEvent["graph"]
  versions?: TraceEvent["versions"]
  asks: Batch[]
  models: (ModelTrace & { thresholds: Thresholds })[]
}

// A score is valid only for the same model, evidence, question, criteria and
// ordered peers. In particular, replay cannot invent an answer to an edited
// match condition, or copy the answer from a later event.
type Answers = Map<string, { scores: (number | null)[]; ids?: string[] }>
const key = (model: string, state: string, questions: readonly Question[]) =>
  JSON.stringify([model, state, questions.map(q => [q.instructions, q.criteria.true, q.criteria.false])])

function answers(record: TraceEvent, model: string, previous: Answers) {
  const batches: Answers = new Map()
  // Full traversal of an incremental trace may need the last intact batch,
  // but only where the hook itself reused every member. Never let an earlier
  // score survive an intervening gap, pruning or a changed batch.
  const reused = new Set(record.graph?.filter(node => node.source === "reused").map(node => node.id))
  for (const [k, batch] of previous)
    if (batch.ids?.every(id => reused.has(id))) batches.set(k, batch)
  for (const step of record.steps) {
    if (step.kind !== "assessment" || typeof step.state !== "string" ||
        !Array.isArray(step.questions) || !Array.isArray(step.scores) ||
        step.scores.length !== step.questions.length ||
        step.scores.some(p => p !== null && !(typeof p === "number" && p >= 0 && p <= 1))) continue
    const ids = step.questions.map(q => q.instructions.match(/^Match \[([^\]]+)\]/)?.[1])
    batches.set(key(model, step.state, step.questions), { scores: step.scores, ids: ids.every(Boolean) ? ids : undefined })
  }
  return batches
}

const elapsed = (start: number) => Math.round((performance.now() - start) * 100) / 100
const blank = (): State => ({ events: [], seen: [], active: [] })

async function compare(records: TraceEvent[], plan: ReturnType<typeof prepare>, signal?: AbortSignal,
  online?: { model: string; cascade: boolean; ask: Ask }) {
  const events: Comparison[] = []
  let state = blank()
  let previous: Answers = new Map()
  let scores = new Map<string,number>()
  let gap = false
  let diverged = false
  let capped = false
  let questions = 0
  for (const record of records) {
    if (signal?.aborted) throw new ReplayError("Replay canceled.")
    const { id, session, host } = record
    const rules = plan.graphs.get(id)
    const original = outcome(record.decisions ?? [], record.sent, record.sessionReply)
    const row: Comparison = { id, original, missing: 0, notes: [], asks: [], models: [] }
    events.push(row)
    if (capped) {
      row.notes.push("Skipped after reaching the replay request limit.")
      continue
    }
    const finish = (candidate: Outcome) => {
      row.candidate = candidate
      if (gap) row.notes.push("An earlier gap prevents a complete comparison.")
      if (diverged) row.notes.push("Later actions are fixed to the recorded sequence after a different intervention.")
      if (!gap && !row.missing) row.changed = JSON.stringify(candidate) !== JSON.stringify(original)
      if (row.missing) gap = true
      if (!!candidate.block !== !!original.block) diverged = true
    }
    if (record.kind === "cancel") {
      state = blank()
      scores.clear()
      previous.clear()
      gap = diverged = false
      row.notes.push("Canceled session state.")
      continue
    }
    if (record.kind === "resume" && rules && host === "antigravity") {
      const versions = validate(rules)
      if (!record.steps.some(step => step.kind === "resume" && (step.channel ?? step.eligible))) {
        row.notes.push("No confirmed context channel for pending guidance.")
        continue
      }
      const pending = state.pendingGraph === hash(JSON.stringify([...versions])) ?
        consumePending(state, rules, versions, session, id) : undefined
      finish(outcome([], pending?.observations.map(o => o.rule) ?? [],
        pending?.guidance.length ? { guidance: header + pending.guidance.join("\n") } : {}))
      continue
    }
    if (!record.event || host === "helper" || record.skipped) {
      row.notes.push(record.skipped || "Outside session rule assessment.")
      continue
    }

    // advance and assess mutate their input. Always retain the actual prior
    // events, including *observed* denials, when testing new interventions.
    const event = { ...record.event }
    delete event.denied
    delete state.pendingGraph
    for (const op of state.active) delete op.pending
    if (event.kind === "prompt") {
      scores.clear()
      previous.clear()
      if (incomplete(state.events)) gap = false
    }
    advance(state, event)
    if (record.prefix?.length && !Bun.deepEquals(state.events, record.prefix)) {
      state = { ...blank(), events: structuredClone(record.prefix) }
      delete state.events.at(-1)!.denied
      scores.clear()
      previous.clear()
      gap = state.events.length > 1 || state.events[0]?.kind !== "prompt"
      row.notes.push("Restored the recorded evidence window. Prior disclosures may be unavailable.")
    }
    if (!rules || !record.decisions) {
      scores.clear()
      previous.clear()
      if (rules?.length) gap = true
      row.notes.push("No recorded session assessment.")
      continue
    }

    const model = online?.model ?? record.model ?? "recorded"
    const current: Answers = online ? new Map() : answers(record, model, previous)
    const ask: Ask = async (input, qs) => {
      const start = performance.now()
      questions += qs.length
      const batch: Batch = { source: "session", thresholds: plan.thresholds,
        state: input, questions: qs, status: "missing", scores: [], ms: 0 }
      row.asks.push(batch)
      if (online && !capped) {
        try {
          const values = await online.ask(input, qs)
          batch.scores = values.map(p => p ?? null)
          batch.status = "live"
        } catch (e) {
          if (e instanceof RequestLimit) {
            capped = true
            row.notes.push("Stopped before exceeding 512 planned requests. Earlier results are retained.")
          } else batch.status = "failed"
        }
      } else if (!online) {
        const saved = current.get(key(model, input, qs))
        if (saved) {
          batch.status = "recorded"
          batch.scores = saved.scores
        }
      }
      if (!batch.scores.length) batch.scores = qs.map(() => null)
      batch.ms = elapsed(start)
      row.missing += batch.scores.filter(p => p === null).length
      return batch.scores.map(p => p ?? undefined)
    }
    const cascade = online ? online.cascade :
      record.steps.some(s => s.kind === "model" && s.source === "session" && s.cascade)
    const cache: Options["incremental"] = plan.incremental && !cascade && !incomplete(state.events) ?
      { model, matches: scores } : undefined
    const result = await withTrace((kind, step) => {
      if (kind === "model") row.models.push({ ...step as ModelTrace, thresholds: plan.thresholds })
      if (kind === "fields" && "graph" in step) {
        const snapshot = step as Partial<TraceEvent>
        row.graph = snapshot.graph
        row.versions = snapshot.versions
      }
    }, () => assess({ host, session, event, followUp: record.followUp },
      { session, revision: record.revision ?? 0, id: record.delivery ?? id, state, prior: [] },
      rules, ask, model, cache, plan.thresholds))
    if (event.kind === "request") {
      const last = state.events.at(-1)!
      if (original.block) last.denied = true
      else delete last.denied
    }
    if (row.missing) row.notes.push(online ? "Some live answers were unavailable." :
      "No usable recorded answers for one or more batches. Fresh scoring requires confirmation.")
    finish(outcome(result.decisions, result.observations.filter(o => o.disclosed).map(o => o.rule), result.reply))
    scores = cache && cache.matches.size <= 4096 ? cache.matches : new Map()
    previous = current
  }
  return { events, questions, thresholds: plan.thresholds, traversal: plan.incremental ? "incremental" : "full",
    missing: events.reduce((n, row) => n + row.missing, 0) }
}

export async function replayTrace(records: TraceEvent[], input: unknown, signal?: AbortSignal) {
  const started = performance.now()
  const plan = prepare(records, input)
  if (!plan.live) return {
    ...await compare(records, plan, signal), mode: "offline", model: "Recorded answers",
    requests: 0, inputTokens: 0, unmetered: 0, ms: elapsed(started)
  }

  const models = await resolveModels(plan.model, plan.version)
  const [primary, secondary] = models
  const layer = secondary ? DecisionModel.cascadeLayer(primary!, secondary) : DecisionModel.layerFor(primary!)
  const deadline = AbortSignal.timeout(120_000)
  const cancel = signal ? AbortSignal.any([deadline, signal]) : deadline
  let remaining = 512
  const run = Effect.gen(function*(){
    const api = yield* DecisionModel
    const result = yield* Effect.tryPromise({
      try: async (scope) => compare(records, plan, scope, {
        model: hash(api.target.cacheKey), cascade: !!secondary,
        ask: async (state, questions) => {
          scope.throwIfAborted()
          const size = models.reduce((n, m) => n + planRequests(state, questions, m).requests.length, 0)
          if (size > remaining) throw new RequestLimit()
          remaining -= size
          const answers = await Effect.runPromise(api.ask("replay", state, questions), { signal: scope })
          return answers.map(a => Result.isSuccess(a) ? a.success : undefined)
        }
      }),
      catch: e => e
    })
    // A request may fail before the adapter can increment its usage counter,
    // and an earlier failed attempt can have unknown billing even on success.
    const calls = result.events.flatMap(row =>
      row.models.flatMap(ask => ask.providers.flatMap(provider => provider.requests)))
    return { ...result, mode: "live", model: api.target.name, requests: calls.length,
      inputTokens: calls.reduce((n, call) => n + (call.tokens ?? 0), 0),
      unmetered: calls.reduce((n, call) => n + Math.max(0, call.attempts.length - 1) + Number(call.tokens == null), 0),
      ms: elapsed(started) }
  })
  try {
    return await Effect.runPromise(run.pipe(Effect.provide(layer)), { signal: cancel })
  } catch (e) {
    if (e instanceof ReplayError) throw e
    throw new ReplayError(cancel.aborted ? "Replay canceled or timed out." : "Could not complete the live comparison.")
  }
}
