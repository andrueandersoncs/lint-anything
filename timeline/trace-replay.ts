// The only inputs to a comparison are captured session events and the user's
// proposed edits. No transcript, selector, prompt hook, feedback detector,
// answer cache, rule writer or impact counter runs during a replay.
import { Effect, Option, Result } from "effect"
import { withCompatibility } from "../session/compatibility.ts"
import { placeUpdates } from "../session/question-order.ts"
import { evidenceGaps, incomplete, type Options } from "../session/engine.ts"
import type { Ask } from "../session/model.ts"
import { hash, isEntryCondition, isGuard, projectRoot, validate } from "../session/rules.ts"
import { describeGuard } from "../session/enforcement.ts"
import { assess, correction, header, usesSignals } from "../session/runtime.ts"
import { advance, consumePending, restoreIntervention, type State } from "../session/state.ts"
import type { Decision, Event, Reply, Rule } from "../session/types.ts"
import {
  configuredModel, configuredSecondaryTarget, configuredTarget, DecisionModel, endpointTarget,
  planRequests, planSessionRequests, requestPlanner, type Question, type Target
} from "../src/decision-model.ts"
import type { ModelTrace } from "../src/model-trace.ts"
import { defaultThreshold, reviewFloor, verdictOf, type Finding } from "../src/lint.ts"
import { withTrace } from "../src/trace-scope.ts"
import { matchBatches, type MatchBatch } from "./trace-cache.ts"
import type { TraceEvent } from "./trace-types.ts"
import { projectBatch, proposedGraph } from "./trace-experiment.js"
export { compareLibrary } from "./trace-library.ts"
export { validateExample } from "./trace-validation.ts"
export { loadRuleGraph } from "../session/rules.ts"
export const guardPreview = (guard: unknown) => isGuard(guard) ? describeGuard(guard) : undefined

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

interface PolicyEdit {
  project: string
  body: string
  criteria: NonNullable<Question["criteria"]>
}

function prepare(records: TraceEvent[], input: unknown) {
  if (!input || typeof input !== "object") throw new ReplayError("Missing replay settings.")
  const { mode, consent, model = "configured", traversal, match, verdict, edits = [], version = "",
    routes = [], projects = [], projectThreshold = defaultThreshold } =
    input as Record<string, unknown>
  if (mode !== "offline" && mode !== "live" || mode === "live" && consent !== true)
    throw new ReplayError("Confirm before sending this session for new decisions.")
  if (model !== "configured" && model !== "primary" && model !== "secondary" ||
      traversal !== "incremental" && traversal !== "full" && traversal !== "both")
    throw new ReplayError("Invalid model or traversal.")
  if (typeof version !== "string" || version && (mode !== "live" || !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,127}$/.test(version)))
    throw new ReplayError("Choose a model name with letters, digits, periods, underscores and hyphens only.")
  const thresholds = { match: confidence(match), verdict: confidence(verdict) }
  const first = records[0]
  if (!first || records.some(r => r.session !== first.session || r.host !== first.host) ||
      !records.some(r => r.event && r.rules?.length && r.decisions))
    throw new ReplayError("Replay needs a captured session with at least one rule assessment.")
  const ids = new Set(records.flatMap(r => r.rules?.map(v => v.id) ?? []))
  if (!Array.isArray(edits) || !Array.isArray(routes) || !Array.isArray(projects))
    throw new ReplayError("Invalid rule edits.")
  const replacements = new Map<string, Rule>()
  const additions = new Map<string, Rule>()
  const policies = new Map<string, PolicyEdit>()
  for (const rule of edits) {
    if (!rule || !ids.has(rule.id) || replacements.has(rule.id) || !Array.isArray(rule.parents ?? []) ||
        Object.keys(rule).some(k => !["id","match","body","parents","conflicts","evidence","context","checkEvidence","checkTools","criteria","enforce","when","project"].includes(k)))
      throw new ReplayError("Edit each recorded rule at most once, keeping its original ID.")
    if (rule.enforce !== undefined && (rule.project || !rule.criteria || !isGuard(rule.enforce)))
      throw new ReplayError("Use a single condition per node in the enforcement guard of a session rule. Check its operators, values and nesting.")
    if (rule.when !== undefined && (rule.project || rule.id === projectRoot || !isEntryCondition(rule.when)))
      throw new ReplayError("Use a valid branch entry condition on a session rule or routing node.")
    replacements.set(rule.id, rule)
  }
  for (const route of routes) {
    if (!route || typeof route.id !== "string" || route.id.startsWith("@") || ids.has(route.id) ||
        additions.has(route.id) || !Array.isArray(route.parents ?? []) ||
        Object.keys(route).some(k => !["id","match","parents","evidence","context","body","when"].includes(k)))
      throw new ReplayError("Use a unique new ID for each routing condition.")
    additions.set(route.id, route)
  }
  for (const policy of projects) {
    if (!policy || policies.has(policy.project) || !records.some(record => record.rules?.some(r => r.project === policy.project)
        && policy.project && projectBatch(record, policy.project)) ||
        ![policy.body,policy.criteria?.true,policy.criteria?.false].every(v => typeof v === "string" && v.trim()) ||
        Object.keys(policy).some(k => !["project","body","criteria"].includes(k)) ||
        Object.keys(policy.criteria).some(k => !["true","false"].includes(k)))
      throw new ReplayError("Choose a captured project check and provide its instruction and both verdicts.")
    policies.set(policy.project, policy)
  }
  // Check every graph revision before any live request.
  const graphs = new Map<string, Rule[]>()
  const used = new Set<string>()
  for (const record of records) {
    if (!record.rules) continue
    for (const rule of record.rules) {
      const edit = replacements.get(rule.id)
      if (edit && edit.project !== rule.project) throw new ReplayError("Cannot change a selector binding in replay.")
      if (edit?.project && (rule.match || rule.parents?.length) && !edit.match && !edit.parents?.length)
        throw new ReplayError("Choose a match condition or a parent for this selector.")
      if (edit?.project && edit.parents?.includes(projectRoot) && (edit.match || edit.parents.length > 1))
        throw new ReplayError("Use the default project work condition alone or replace it with a custom path.")
    }
    const routes = new Map([...additions].map(([id,r])=>[id,{...r}]))
    placeUpdates(record.rules,[...routes.values()])
    const rules: Rule[] = proposedGraph(record.rules, replacements, routes)
    try { validate(rules) }
    catch { throw new ReplayError("Invalid session rule, enforcement guard, missing parent, conflict or cycle in a captured graph.") }
    for (const rule of rules) {
      if (additions.has(rule.id)) continue
      used.add(rule.id)
      for (const parent of rule.parents ?? []) used.add(parent)
    }
    graphs.set(record.id, rules)
  }
  // Follow the new ancestors from recorded nodes. An unattached chain of
  // proposed conditions must never trigger model calls.
  for (const id of used) for (const parent of additions.get(id)?.parents ?? []) used.add(parent)
  if ([...additions.keys(), ...replacements.keys()].some(id => !used.has(id)))
    throw new ReplayError("Attach every new routing condition as a parent and remove edits to unused conditions.")
  return { live: mode === "live", model: model as ModelChoice, version, incremental: traversal !== "full",
    both: traversal === "both", thresholds, graphs, policies, projectThreshold: confidence(projectThreshold) }
}

interface Outcome {
  recoveredCorrections?: string[]
  matched: string[]
  sent: string[]
  guidance: string
  block: string
  unknownProjects?: string[]
  decisions: Decision[]
}

function outcome(decisions: Decision[], sent: string[], reply?: Reply, recoveredCorrections?: string[]): Outcome {
  return { decisions, ...(recoveredCorrections?.length ? {recoveredCorrections} : {}),
    matched: decisions.filter(d => d.applicable && !d.project).map(d => d.id),
    sent, guidance: reply?.guidance ?? "", block: reply?.block ?? "" }
}

// The combined hook response is the record of intervention. Learning offers
// are outside this experiment, so compare instruction guidance separately.
function recorded(record: TraceEvent) {
  return outcome(record.decisions ?? [], record.sent, {
    guidance: record.sessionReply?.guidance,
    block: record.reply?.block ?? record.sessionReply?.block
  }, record.delivery ? record.observations?.filter(o => o.resolves && o.event !== record.delivery).map(o => o.rule) : undefined)
}

const projectViolations = (decisions: Decision[]) =>
  decisions.flatMap(d => d.project && d.verdict === "violation" ? [d.project] : [])

// Hold the observed items fixed for selectors that still match. A new path
// cannot tell us which items the selector would have returned at that time.
type Score = (state: string, qs: readonly Question[], source?: string) => ReturnType<Ask>
async function projectOutcome(record: TraceEvent, original: Outcome, candidate: Outcome, row: Comparison,
  plan: ReturnType<typeof prepare>, ask: Score) {
  const unknown: string[] = []
  for (const decision of candidate.decisions) {
    if (!decision.project || !decision.applicable) continue
    const policy = plan.policies.get(decision.project)
    const prior = original.decisions.find(d => d.id === decision.id)
    if (!prior?.applicable) {
      unknown.push(decision.project)
      continue
    }
    const check = record.steps.find(s => s.kind === "artifact" && s.rule === decision.project)
    const findings = check?.findings as Finding[] | undefined
    if (!findings || !plan.live && findings.some(f => f.violates == null)) {
      unknown.push(decision.project)
      continue
    }
    if ((!policy && !plan.live && plan.projectThreshold === defaultThreshold) || !findings.length) {
      // The observed verdict and confirmation are valid for this unchanged
      // question and item. Never create new confirmation credit in a replay.
      Object.assign(decision, prior)
      if (findings) row.artifacts.push({ kind:"artifact", rule:decision.project, findings,
        threshold:plan.projectThreshold, reused:true })
      continue
    }
    const batch = projectBatch(record, decision.project) as ModelTrace | undefined
    if (!batch || batch.questions.some(q => q.mediaCount)) {
      unknown.push(decision.project)
      continue
    }
    const questions = batch.questions.map(q => ({
      instructions: q.instructions, criteria: policy?.criteria ?? q.criteria
    }))
    const scores = await ask(policy?.body ?? batch.state, questions, decision.project)
    const verdicts = scores.map(p => p == null ? "inconclusive" : verdictOf(p, reviewFloor, plan.projectThreshold))
    for (const [i, finding] of findings.entries()) {
      if (finding.violates == null || scores[i] == null || finding.verdict === verdicts[i]) continue
      const { item, path, lines, verdict } = finding
      ;(row.itemChanges ??= []).push({ project:decision.project, index:i, item, path, lines,
        before:verdict, after:verdicts[i]! })
    }
    row.artifacts.push({ kind:"artifact", rule:decision.project, threshold:plan.projectThreshold, reused:false,
      findings:findings.map(({policy,item,path,lines},i) => ({
        item, policy, path, lines, verdict:verdicts[i]!, violates:scores[i],
        reason:scores[i] == null ? "No answer" : verdicts[i] === "pass" ? undefined : questions[i]!.criteria?.true
      })) })
    decision.verdict = verdicts.includes("violation") ? "violation" :
      verdicts.every(v => v === "pass") ? "pass" : "inconclusive"
    // A retained confirmation still applies to an unchanged passing recheck.
    // Rescoring alone can never establish a new confirmation.
    if (prior.resolves && decision.verdict === "pass") decision.resolves = true
    if (scores.includes(undefined)) unknown.push(decision.project)
  }
  if (unknown.length) {
    candidate.unknownProjects = unknown
    row.notes.push("Missing items, attachments or scores prevent a complete project verdict for " + unknown.join(", ") + ".")
  }
  if (record.followUp) return
  const violations = projectViolations(candidate.decisions)
  if (violations.length) {
    if (Bun.deepEquals(violations, projectViolations(original.decisions)) &&
        candidate.block === (record.sessionReply?.block ?? "")) candidate.block = original.block
    else candidate.block = [correction(violations), candidate.block].filter(Boolean).join("\n")
  }
}

type Thresholds = NonNullable<Options["thresholds"]>
interface Batch {
  source: string
  thresholds: Thresholds
  state: string
  questions: readonly Question[]
  scores: (number | null)[]
  status: "recorded" | "live" | "missing" | "failed" | "shared"
  ms: number
}
interface Comparison {
  id: string
  original: Outcome
  candidate?: Outcome
  changed?: boolean
  fallback?: string
  missing: number
  itemChanges?: Array<Pick<Finding,"item"|"path"|"lines"> & {
    project: string; index: number; before: Finding["verdict"]; after: Finding["verdict"]
  }>
  notes: string[]
  graph?: TraceEvent["graph"]
  versions?: TraceEvent["versions"]
  asks: Batch[]
  artifacts: { kind:"artifact"; rule:string; findings:Finding[]; reused:boolean; threshold:number }[]
  models: (ModelTrace & { thresholds: Thresholds })[]
}

// A score is valid only for the same model, evidence, question, criteria and
// ordered peers. In particular, replay cannot invent an answer to an edited
// match condition, or copy the answer from a later event.
type Answers = Map<string, { scores: (number | null)[]; match?: MatchBatch }>
const key = (model: string, state: string, questions: readonly Question[]) =>
  JSON.stringify([model, state, questions.map(q => [q.instructions, q.criteria?.true, q.criteria?.false])])

function answers(record: TraceEvent, model: string, previous: Answers) {
  const batches = matchBatches(record, "assessment")
  const current: Answers = new Map(), pending: Answers = new Map()
  // Full traversal of an incremental trace may need the last intact batch,
  // but only where the hook itself reused every member. Pending prompt
  // answers stay invisible to the current event, even on a full traversal.
  for (const [k, batch] of previous) {
    if (!batch.match) continue
    const status = batches.carry(batch.match)
    if (status === "reused") current.set(k, batch)
    if (status === "pending") pending.set(k, batch)
  }
  for (const step of record.steps) {
    if (step.kind !== "assessment" || typeof step.state !== "string" ||
        !Array.isArray(step.questions) || !Array.isArray(step.scores) ||
        step.scores.length !== step.questions.length ||
        step.scores.some(p => p !== null && !(typeof p === "number" && p >= 0 && p <= 1))) continue
    current.set(key(model, step.state, step.questions), { scores: step.scores, match: batches.asked(step) })
  }
  return { current, next: pending.size ? new Map([...current, ...pending]) : current }
}

const elapsed = (start: number) => Math.round((performance.now() - start) * 100) / 100
const blank = (): State => ({ events: [], seen: [], active: [] })

type Run = { model: string; cascade: boolean; ask: Score; shared?: Answers }

async function compare(records: TraceEvent[], plan: ReturnType<typeof prepare>, signal?: AbortSignal, online?: Run) {
  const events: Comparison[] = []
  let state = blank()
  let previous: Answers = new Map()
  let last: { model: string; revision?: number } | undefined
  let scores = new Map<string,number>()
  const reviews = new Map<string, number[]>()
  const observations = new WeakMap<Event, readonly string[]>()
  let gap = false
  let diverged = false
  const uncertainRechecks = new Set<string>()
  let capped = false
  let questions = 0
  for (const record of records) {
    if (signal?.aborted) throw new ReplayError("Replay canceled.")
    const { id, session, host } = record
    let rules = plan.graphs.get(id)
    if (record.kind === "prompt" && !record.event?.continuation && !record.skipped ||
        record.kind === "cancel" && !record.skipped) uncertainRechecks.clear()
    const withheld = record.followUp ? rules?.flatMap(r =>
      r.project && uncertainRechecks.has(r.project) ? [r.project] : []) : undefined
    if (withheld?.length && rules) {
      // Live continuation checks require confirmed flags from the previous
      // block. If those flags would differ, the observed acknowledgement
      // cannot establish eligibility for this branch in the proposed run.
      rules = rules.filter(r => !r.project || !withheld.includes(r.project))
      if (!rules.some(r => r.project && r.parents?.includes(projectRoot)))
        rules = rules.filter(r => r.id !== projectRoot)
    }
    const original = recorded(record)
    const row: Comparison = { id, original, missing: 0, notes: [], asks: [], models: [], artifacts: [] }
    events.push(row)
    if (capped) {
      row.notes.push("Skipped after reaching the replay request limit.")
      continue
    }
    const finish = (candidate: Outcome) => {
      if (withheld?.length) {
        candidate.unknownProjects = [...candidate.unknownProjects ?? [], ...withheld]
        row.notes.push("The earlier findings changed. The recorded confirmation cannot authorize a proposed recheck of " +
          withheld.join(", ") + ".")
      }
      if (record.kind === "stop" && !record.followUp) {
        uncertainRechecks.clear()
        for (const name of projectViolations(original.decisions)) {
          const oldItems = record.steps.find(s => s.kind === "artifact" && s.rule === name)?.findings as Finding[] | undefined
          const nextItems = row.artifacts.find(s => s.rule === name)?.findings
          if (candidate.unknownProjects?.includes(name) || !candidate.decisions.some(d =>
            d.project === name && d.verdict === "violation") || oldItems?.some((item, i) =>
            (item.verdict === "violation") !== (nextItems?.[i]?.verdict === "violation")))
            uncertainRechecks.add(name)
        }
      }
      row.candidate = candidate
      if (gap) row.notes.push("An earlier gap prevents a complete comparison.")
      if (diverged) row.notes.push("Later actions are fixed to the recorded sequence after a different intervention.")
      // A change in eligibility can be known while the new selector's
      // verdict is unknowable. Keep such rows out of both outcome totals.
      if (!gap && !row.missing && !candidate.unknownProjects?.length)
        row.changed = !!row.itemChanges?.length || !Bun.deepEquals(candidate,original)
      if (row.missing) gap = true
      if (!candidate.unknownProjects && !!candidate.block !== !!original.block) diverged = true
    }
    const boundary = record.steps.find(step=>step.kind==="historyBoundary")
    if (boundary || record.kind === "cancel" && !record.skipped) {
      state = blank()
      scores.clear()
      previous.clear()
      uncertainRechecks.clear()
      gap = diverged = false
      row.notes.push(typeof boundary?.reason === "string" ? boundary.reason : "Canceled session state.")
      if (record.kind === "cancel") continue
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
    if (event.kind === "prompt" && !event.continuation && incomplete(state.events)) {
      scores.clear()
      previous.clear()
      gap = false
    }
    advance(state, event)
    // The original trace is immutable. Only import verified transitions
    // from unknown to known status on otherwise identical result events.
    const recovered:number[] = []
    const indices = record.steps.find(s => s.kind === "recovery")?.indices
    if (record.prefix?.length === state.events.length+1 && Array.isArray(indices) && event.kind==="stop") {
      const i = state.events.length-1
      const request = state.events[i-1], receipt = record.prefix[i]
      if (indices.includes(i) && request?.kind==="request" && !request.denied && request.call &&
          receipt?.kind==="result" && receipt.call===request.call && receipt.tool===request.tool &&
          receipt.text===request.text && typeof receipt.success==="boolean") {
        state.events.splice(i,0,{...receipt})
        recovered.push(i)
      }
    }
    if (record.prefix?.length === state.events.length && Array.isArray(indices)) {
      for (const i of indices) {
        const before = state.events[i], after = record.prefix[i]
        if (Number.isInteger(i) && before?.kind === "result" && before.success === undefined &&
            typeof after?.success === "boolean" && Bun.deepEquals({...before,success:after.success},after)) {
          before.success = after.success
          recovered.push(i)
        }
      }
    }
    if (record.prefix?.length && !Bun.deepEquals(state.events, record.prefix)) {
      recovered.length = 0
      state = { ...blank(), events: structuredClone(record.prefix) }
      delete state.events.at(-1)!.denied
      scores.clear()
      previous.clear()
      gap = state.events.length > 1 || state.events[0]?.kind !== "prompt"
      row.notes.push("Restored the recorded evidence window. Prior disclosures may be unavailable.")
    }
    // When no branch observed learning at capture time, detection ran in
    // parallel with matching. Keep its observations separate from the
    // recorded prefix so an unchanged replay uses the exact model input.
    if (event.kind === "prompt") {
      const signals = record.steps.find(s => s.kind === "offers")?.signals
      if (Array.isArray(signals)) observations.set(state.events.at(-1)!, signals)
      else if (rules?.some(usesSignals) && !record.rules?.some(usesSignals)) {
        gap = true
        row.notes.push("The original hook did not record learning observations for this prompt.")
      }
    }
    // The hook skips assessment when there are no session rules. In a
    // selector-only project that is a known empty result until Stop. New
    // routing conditions still have to see the prompt and operations.
    const emptyGraph = record.rules?.length === 0 && !record.incomplete &&
      state.events[0]?.kind === "prompt" && !!state.events[0].text && !incomplete(state.events)
    if (!rules || (!record.decisions && !emptyGraph)) {
      scores.clear()
      previous.clear()
      if (rules?.length) gap = true
      row.notes.push("No recorded session assessment.")
      continue
    }

    const model = online?.model ?? record.model ?? "recorded"
    if (last && (last.model !== model || last.revision != null && record.revision !== last.revision + 1)) {
      previous.clear()
      scores.clear()
    }
    last = { model, revision: record.revision }
    const offline = online ? undefined : answers(record, model, previous)
    const ask: Score = async (input, qs, project) => {
      const start = performance.now()
      questions += qs.length
      const batch: Batch = { source: project ?? "session", thresholds: plan.thresholds,
        state: input, questions: qs, status: "missing", scores: [], ms: 0 }
      row.asks.push(batch)
      // Paired runs control model variability and cost by sharing a live
      // answer only at the same event, for the same ordered batch.
      const fingerprint = key(model, input, qs)
      const address = online?.shared ? JSON.stringify([id, project, fingerprint]) : ""
      const shared = online?.shared?.get(address)
      if (shared) {
        batch.scores = shared.scores
        batch.status = "shared"
      } else if (online && !capped) {
        try {
          const values = await online.ask(input, qs, project)
          batch.scores = values.map(p => p ?? null)
          batch.status = "live"
        } catch (e) {
          if (e instanceof RequestLimit) {
            capped = true
            row.notes.push("Stopped before exceeding 512 planned requests. Earlier results are retained.")
          } else batch.status = "failed"
        }
      } else if (!online) {
        const item = project && projectBatch(record, project)
        const saved = !project ? offline?.current.get(fingerprint) :
          item && fingerprint === key(model, item.state, item.questions) ? item : undefined
        if (saved) {
          batch.status = "recorded"
          batch.scores = saved.scores
        }
      }
      if (!batch.scores.length) batch.scores = qs.map(() => null)
      if (!shared) online?.shared?.set(address, { scores: batch.scores })
      batch.ms = elapsed(start)
      row.missing += batch.scores.filter(p => p === null).length
      return batch.scores.map(p => p ?? undefined)
    }
    const cascade = online ? online.cascade :
      record.steps.some(s => s.kind === "model" && s.source === "session" && s.cascade)
    if (plan.incremental) {
      row.fallback = cascade ? "The configured model pair prevents safe reuse." :
        evidenceGaps(state.events).broken ? "The evidence window is incomplete." :
        !state.events.some(e => e.kind === "prompt") ? "No prompt started this window." : undefined
      if (row.fallback) row.notes.push("Score reuse disabled. " + row.fallback)
    }
    const cache: Options["incremental"] = plan.incremental && !row.fallback ?
      { model, matches: scores } : undefined
    // Reconstruct a cache hit only from the actual version-bound review
    // recorded at this event. Never consult the checkout's current cache.
    const reviewed = record.steps.find(s => s.kind === "compatibility")
    if (!online) {
      reviews.clear()
      if (reviewed?.reused && typeof reviewed.key === "string" && Array.isArray(reviewed.scores))
        reviews.set(reviewed.key, reviewed.scores)
    }
    const reviewer = online ? !cascade : !!reviewed
    const candidate = await withTrace((kind, step) => {
      if (kind === "model") row.models.push({ ...step as ModelTrace, thresholds: plan.thresholds })
      if (kind === "fields" && "graph" in step) {
        const snapshot = step as Partial<TraceEvent>
        row.graph = snapshot.graph
        row.versions = snapshot.versions
      }
    }, async () => {
      const prefix = state.events
      if (rules.some(usesSignals) && !record.rules?.some(usesSignals)) {
        state.events = prefix.map(e => {
          const signals = observations.get(e)
          return signals?.length ? { ...e, signals } : e
        })
      }
      const result = await assess({ host, session, event, followUp: record.followUp },
        { session, revision: record.revision ?? 0, id: record.delivery ?? id, state, prior: [], recovered },
        rules, reviewer ? withCompatibility(ask, model, reviews) : ask, model, cache, plan.thresholds)
      state.events = prefix
      const candidate = outcome(result.decisions, result.observations.filter(o => o.disclosed).map(o => o.rule), result.reply,
        result.observations.filter(o => o.resolves && o.event !== (record.delivery ?? id)).map(o => o.rule))
      await projectOutcome(record, original, candidate, row, plan, ask)
      return candidate
    })
    if (event.kind === "request" || event.kind === "stop")
      restoreIntervention(state, !!original.block, record.interventions)
    if (row.missing) row.notes.push(online ? "Some live answers were unavailable." :
      "No usable recorded answers for one or more batches. Fresh scoring requires confirmation.")
    finish(candidate)
    scores = cache && cache.matches.size <= 4096 ? cache.matches : new Map()
    if (offline) previous = offline.next
  }
  return { events, questions, thresholds: plan.thresholds, traversal: plan.incremental ? "incremental" : "full",
    missing: events.reduce((n, row) => n + row.missing, 0) }
}

async function experiment(records: TraceEvent[], plan: ReturnType<typeof prepare>, signal?: AbortSignal, online?: Run) {
  if (plan.both && online) online.shared = new Map()
  const result = await compare(records, plan, signal, online)
  if (!plan.both) return result
  const full = await compare(records, { ...plan, incremental:false }, signal, online)
  const pairs = result.events.map((row,i) => {
    const other = full.events[i]!
    if (row.fallback) return "fallback"
    if (row.changed === undefined || other.changed === undefined ||
        row.candidate?.unknownProjects || other.candidate?.unknownProjects) return "unknown"
    return Bun.deepEquals(row.candidate, other.candidate) && Bun.deepEquals(row.itemChanges, other.itemChanges)
      ? "same" : "different"
  })
  return { ...result, full, pairs }
}

export async function replayTrace(records: TraceEvent[], input: unknown, signal?: AbortSignal) {
  const started = performance.now()
  const plan = prepare(records, input)
  if (!plan.live) return {
    ...await experiment(records, plan, signal), mode: "offline", model: "Recorded answers",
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
      try: async (scope) => experiment(records, plan, scope, {
        model: hash(api.target.cacheKey), cascade: !!secondary,
        ask: async (state, questions, project) => {
          scope.throwIfAborted()
          const planner = project === undefined ? planSessionRequests : planRequests
          const size = models.reduce((n, m) => n + planner(state, questions, m).requests.length, 0)
          if (size > remaining) throw new RequestLimit()
          remaining -= size
          const answers = await Effect.runPromise(api.ask("replay", state, questions).pipe(
            Effect.provideService(requestPlanner, planner)
          ), { signal: scope })
          return answers.map(a => Result.isSuccess(a) ? a.success : undefined)
        }
      }),
      catch: e => e
    })
    // A request may fail before the adapter can increment its usage counter,
    // and an earlier failed attempt can have unknown billing even on success.
    const calls = [...result.events, ...("full" in result ? result.full.events : [])].flatMap(row =>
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

export { propose } from "./trace-refinement.ts"
