import { batchKey, cachedBatch, scenarioOrder, scoreBatch } from "./batch.ts"
import type { Question } from "../src/decision-model.ts"
import { Frame, checkpointKey, localInput, localQuestion, type Context } from "./context.ts"
import { compatible } from "./compatibility.ts"
import { combine, fact, guardChecks, no, observeEarlier, scored, yes, type EnforcementStep } from "./enforcement.ts"
import type { Ask } from "./model.ts"
import { eventContent, scenarioQuestion } from "./scenario.ts"
import { agentCompleted, foregroundComplete, toolName } from "./operations.ts"
import { inCheckScope, localCase, projectRoot, validate } from "./rules.ts"
import { turnStart, type Event, type Kind, type Rule, type Decision } from "./types.ts"

export interface Match {
  id: string
  promptBatch?: string // exact ordered local questions and evidence, for trace attribution
  promptIndex?: number // zero-based position in that batch, independent of the local ID
  score?: number
  applicable?: boolean
  source: "asked" | "reused" | "pruned" | "inherited" | "unavailable"
  parentBlocked?: boolean
  reason?: string
  retained?: number // one-based event establishing the current context
  compatible?: number
  condition?: EnforcementStep
  enforcement?: EnforcementStep[]
}

export interface Options {
  // Pure routing graphs can bind a question to a narrower evidence view.
  // Dependencies order observations. Only parents establish alternative paths.
  routing?: {
    dependencies: Map<string, string[]>
    observations: (results: Map<string, boolean | undefined>) => string[]
    input: (id: string) => string
    question: (id: string) => Question
  }
  context?: Context
  graph?: Map<string, Match>
  // Scores for matched cases, including incremental hits. Collect
  // without requiring full decision traces or another provider request.
  priorities?: Map<string, number>
  // Live Stop supplies the selector capability. A replay can reproduce
  // eligibility but has no way to execute a project command.
  select?: (leaves: Decision[]) => Promise<void>
  // The dashboard can compare thresholds in memory. Hooks always use the defaults.
  thresholds?: { match: number; verdict: number }
  // The same matcher can run with an empty snapshot or with reuse disabled.
  incremental?: { model: string; matches: Map<string, number> }
  interventions?: Map<string, number>  // rule -> event index of the earlier breach
  recovery?: Map<string, EnforcementStep>
  followUp?: boolean
  missingChecks?: Set<string>
  evaluated?: Set<string>
  blocked?: Set<string>
}

export async function matches(rules: Rule[], events: Event[], ask: Ask, options: Options = {}, versions = validate(rules)) {
  if (!events.length) throw new Error("Missing session evidence")
  // Accept earlier Markdown at the boundary. A lone semantic entry
  // condition is the same case as a match, including batching and replay.
  // A locally edited older rule can also have a separate prerequisite.
  // Keep both checks for that rule without invalidating unrelated branches.
  rules = rules.map(rule => rule.match ? rule : localCase(rule))
  if (!rules.some(r => r.context)) return step(rules, events, ask, options, versions)
  const context = options.context ?? { model:options.incremental?.model ?? "replay" }
  const key = (prefix:Event[]) => checkpointKey(context.model, versions, options.thresholds?.match, prefix)
  // A delayed result, changed rule, model or threshold invalidates the fold.
  // Reconstruct facts only. Never replay a host action or a disclosure.
  let prior = context.previous
  // On live installation or a changed hierarchy, begin at the current
  // prompt. Earlier turns never received these rules. Do not infer old
  // approvals or spend the hook deadline replaying an unbounded backlog.
  const graph = key([])
  const start = context.live && prior?.graph !== graph
    ? turnStart(events) : prior?.start ?? 0
  if (!prior || prior.key !== key(events.slice(0,-1))) {
    const rewind = prior?.rewind
    const valid = rewind && rewind.index < events.length && rewind.before.key === key(events.slice(0,rewind.index))
    prior = valid ? rewind.before : undefined
    const session = rules.filter(r => !r.project && !r.id.startsWith("@"))
    for (let n = valid ? rewind.index + 1 : start + 1; n < events.length; n++) {
      const prefix = events.slice(0,n)
      const replay: Context = { model:context.model, host:context.host, previous:prior }
      await step(session,prefix,ask,{context:replay, thresholds:options.thresholds},versions,new Frame(session,prefix,prior))
      prior = replay.next
      if (prior) {
        prior.graph = graph
        if (start) prior.start = start
      }
    }
  }
  context.previous = prior
  const result = await step(rules,events,ask,{...options,context},versions,new Frame(rules,events,prior))
  if (context.next) {
    context.next.graph = graph
    if (start) context.next.start = start
  }
  return result
}

async function step(rules: Rule[], events: Event[], ask: Ask, options: Options, versions: Map<string,string>, frame?: Frame) {
  const byId = new Map(rules.map(rule => [rule.id, rule]))
  const matched = new Map<string, boolean | undefined>()
  const order = new Set<string>()
  const gaps = evidenceGaps(events)
  const unavailableEvent = gaps.broken && brokenCurrentEvent(events)
  const incremental = gaps.broken ? undefined : options.incremental
  // Some hosts omit the final reply. That alone need not invalidate a
  // confirmed prompt or edit. Lost events, including a truncated prompt,
  // must never start a command based on a possibly superseded request.
  // Restrict both the inherited matches and the question's parent paths to
  // those with available evidence, including through shared routing nodes.
  const unavailable = new Set<string>()
  const next = new Map<string, number>()
  // Keep just the last prompt's contextual scores across tool and Stop
  // events. No obligation, branch eligibility or verdict comes from here.
  // Detector and session traversals share a snapshot. Each replaces only
  // its own generation. Re-evaluate guards and edges even on a score hit.
  if (incremental) for (const [key,score] of incremental.matches) {
    if (options.routing ? !key.startsWith("r:") :
        key.startsWith("r:") || (key.startsWith("p:") || key.startsWith("g:") || key.startsWith("l:")) && events.at(-1)!.kind !== "prompt") next.set(key,score)
  }
  const host = options.context?.host
  const promptInputs = new Set<string>()
  const routing = options.routing
  const entry = incremental && !routing && events.at(-1)!.kind === "prompt"
    ? cachedBatch(ask,incremental.model,incremental.matches,next,"g:") : ask
  const retained = frame && new Map(turnStart(events)===events.length-1 ? [] : options.context?.previous?.guards)
  if (retained) await observeEarlier(rules,events,entry,options.thresholds?.match,retained,host)
  // A single established path suffices. Uncertainty cannot establish a path.
  while (matched.size < rules.length) {
    const level = rules.filter(rule => !matched.has(rule.id) && rule.parents?.every(p => matched.has(p)) !== false &&
      frame?.ready(rule.id,matched) !== false && routing?.dependencies.get(rule.id)?.every(p => matched.has(p)) !== false)
    if (!level.length) throw Error("Cyclic or unresolved rule dependencies")
    const batches = new Map<string, Rule[]>()
    // Reuse the same expression evaluator for branch entry and later enforcement.
    // Only evaluate guards on reachable paths, with the complete ordered turn.
    const gates = new Map(level.flatMap(r => {
      const gate = r.context && frame?.gate(r,matched,unavailableEvent)
      return gate ? [[r.id,gate] as const] : []
    }))
    const guarded = level.filter(r => r.when && !gates.has(r.id) && (r.context || !r.parents?.length ||
      r.parents.some(id => matched.get(id) === true)))
    const conditions = await guardChecks(guarded.map(r => ({ ...r, enforce: r.when })),
      routing ? [{kind:"prompt", signals:routing.observations(matched)}] : events, entry, options.thresholds?.match, retained,false,host)
    for (const rule of level) {
      order.add(rule.id)
      const gate = gates.get(rule.id)
      if (gate) {
        matched.set(rule.id,gate.applicable)
        if (gate.source === "unavailable") options.missingChecks?.add(rule.id)
        options.graph?.set(rule.id,gate)
        continue
      }
      const parents = rule.parents ?? []
      if (!rule.context && parents.length && !parents.some(id => matched.get(id) === true)) {
        const uncertain = parents.some(id => matched.get(id) === undefined)
        if (parents.some(p => unavailable.has(p))) {
          unavailable.add(rule.id)
          options.missingChecks?.add(rule.id)
        }
        matched.set(rule.id, uncertain ? undefined : false)
        options.graph?.set(rule.id, { id:rule.id, source:"pruned", parentBlocked:true,
          reason:uncertain ? "Parent match uncertain" : "All parent paths excluded" })
        continue
      }
      const needsResult = !rule.evidence || rule.evidence.includes("result")
      const needsReply = rule.evidence?.includes("stop") || rule.criteria && !rule.evidence
      // A linked completion without a status says nothing about success,
      // but a selector can inspect the files once work has settled. A leaf
      // without its own question inherits the checked parent inputs.
      const scopedSelector = rule.id === projectRoot || rule.project && (parents.length || rule.match)
      const unsettled = gaps.broken || gaps.pending && events.at(-1)?.kind === "stop"
      const needsOutcome = needsResult && (rule.match || rule.evidence)
      const missingInput = gaps.result && needsResult || gaps.reply && needsReply
      const unavailableInput = rule.project || rule.id === projectRoot
        ? scopedSelector && (unsettled || gaps.result && needsOutcome) || gaps.reply && rule.evidence?.includes("stop")
        : missingInput
      if (!rule.context && unavailableInput) {
        unavailable.add(rule.id)
        options.missingChecks?.add(rule.id)
        matched.set(rule.id, undefined)
        options.graph?.set(rule.id, { id:rule.id, source:"unavailable", reason:"Incomplete session evidence" })
        continue
      }
      const condition = conditions.get(rule.id)
      if (rule.when && condition?.result !== "yes") {
        // An unknown structural prerequisite cannot be inferred by a descendant.
        if (condition?.result !== "no") unavailable.add(rule.id)
        matched.set(rule.id, condition?.result === "no" ? false : undefined)
        options.graph?.set(rule.id, { id:rule.id, source:"pruned", condition, reason:"Entry condition unmet" })
        continue
      }
      // A selector with no guard inherits the union of its parent paths.
      // A bare Stop installation has no session evidence and uses root
      // leaves for its existing, unconditional checks.
      if (!rule.match) {
        // A contextual guard can decide the whole case. Frame.gate already checked the path.
        const applies = !!rule.context || !parents.length || parents.some(p => matched.get(p) === true)
        matched.set(rule.id, applies || undefined)
        // A factored instruction keeps the selection priority of its
        // original question, now asked exactly once by its router.
        if (applies && rule.criteria && !rule.context && options.priorities) {
          const score = options.priorities.get(parents[0]!)
          if (score !== undefined) options.priorities.set(rule.id,score)
        }
        options.graph?.set(rule.id, { id:rule.id, source:"inherited", condition,
          reason: !parents.length ? condition ? "Entry condition met" : "Standalone Stop" : applies ? "Parent matched" : "Parent match uncertain" })
        continue
      }
      // Only the current eligible event goes on the wire. An older
      // selector can run at Stop but name an earlier kind of observation.
      let state: string
      if (routing) state = routing.input(rule.id)
      else {
        const index = !rule.evidence ? events.length-1 : events.findLastIndex(e => rule.evidence!.includes(e.kind))
        const scoped = rule.matchWindow === "turn" || rule.id === projectRoot || rule.project && !parents.length
        if (index < (scoped ? turnStart(events) : 0) || events[index]!.incomplete) {
          matched.set(rule.id, undefined)
          options.missingChecks?.add(rule.id)
          options.graph?.set(rule.id,{id:rule.id,source:"unavailable",reason:"No complete event in scope"})
          continue
        }
        state = localInput(events[index]!,host)
        if (events[index]!.kind === "prompt") promptInputs.add(state)
      }
      if (!batches.has(state)) batches.set(state, [])
      batches.get(state)!.push(rule)
    }
    await Promise.all([...batches].map(async ([state, batch]) => {
      // Keep each score attached to its rule through the permutation.
      const items = batch.map(rule => ({rule, question:routing ? routing.question(rule.id) : localQuestion(rule)}))
        .sort((a,b)=>scenarioOrder(a.question.instructions,b.question.instructions))
      const questions = items.map(item=>item.question)
      // The ordered questions and input determine the reusable result.
      // A local label, guidance edit or graph rename cannot change that result.
      const digest = incremental && batchKey(incremental.model,state,questions)
      const promptBatch = promptInputs.has(state) ? digest : undefined
      const group = digest && (routing ? "r:" : promptBatch ? "p:" : "") + digest
      const {scores,reused} = await scoreBatch(ask,state,questions,incremental?.matches,next,group)
      items.forEach(({rule}, i) => {
        const score = scores[i]
        const threshold = options.thresholds?.match
        if (score !== undefined && yes(score, threshold)) options.priorities?.set(rule.id, score)
        matched.set(rule.id, yes(score, threshold) ? true : no(score, threshold) ? false : undefined)
        options.graph?.set(rule.id, {
          id: rule.id, score, source: reused ? "reused" : "asked", condition: conditions.get(rule.id),
          ...(promptBatch && {promptBatch,promptIndex:i}),
          reason: score === undefined ? "No answer" : no(score, threshold) ? "Excluded by score" :
            !yes(score, threshold) ? "Uncertain match" : !rule.criteria ? "Routing condition met" : undefined
        })
      })
    }))
    frame?.observe(level,matched,options.graph)
  }
  // Replace each generation at its next observation.
  if (options.incremental) {
    options.incremental.matches.clear()
    for (const [key, value] of next) options.incremental.matches.set(key, value)
  }
  const suppressed = new Set<string>()
  const selected = rules.filter(r => r.criteria && matched.get(r.id))
  const conflicts = new Set<string>()
  for (const rule of selected) {
    for (const id of rule.conflicts ?? []) {
      if (matched.get(id)) conflicts.add(rule.id).add(id)
    }
  }
  for (const id of conflicts) {
    matched.set(id, undefined)
    const node = options.graph?.get(id)
    if (node) node.reason = "Explicit rule conflict"
  }
  const peers = selected.filter(r => !conflicts.has(r.id))
  if (peers.length > 1) {
    // A proposed action can breach a rule without the rules contradicting
    // one another. Compare obligations before evaluating what the agent did.
    const scores = await compatible(rules, peers, versions, ask, options.thresholds?.match)
    peers.forEach((r, i) => {
      const node = options.graph?.get(r.id)
      if (node) node.compatible = scores[i]
      if (!yes(scores[i], options.thresholds?.match)) {
        matched.set(r.id, undefined)
        if (node) node.reason = "Compatibility unconfirmed"
      }
    })
  }
  // Compatibility can suppress a path after traversal. Walk in the same
  // topological order and retain descendants with a surviving alternative.
  for (const rule of selected) if (!matched.get(rule.id)) suppressed.add(rule.id)
  if (suppressed.size) for (const id of order) {
    const parents = byId.get(id)!.parents ?? []
    if (!parents.some(p => suppressed.has(p)) ||
        parents.some(p => !suppressed.has(p) && (matched.get(p) === true || frame?.established(p)))) continue
    suppressed.add(id)
    if (matched.get(id) === false) continue
    matched.set(id, undefined)
    const node = options.graph?.get(id)
    if (node) node.reason = "Parent instruction suppressed"
  }
  if (frame && options.context) {
    const { context } = options
    await frame.checkAddress(ask,options.thresholds?.match,host)
    const last = events.at(-1)!
    const rewind = context.previous?.rewind ?? (context.previous && last.kind === "result" && last.success === undefined && !foregroundComplete(last)
      ? {index:events.length-1,before:context.previous} : undefined)
    context.next = { ...rewind && {rewind}, key:checkpointKey(context.model, versions, options.thresholds?.match, events),
      ...(retained?.size && {guards:[...retained]}), ...frame.finish(suppressed, context, options.graph) }
    context.clarify = frame.clarify
  }
  if (options.graph) for (const node of options.graph.values()) node.applicable = matched.get(node.id)
  return matched
}

function checks(rule: Rule, last: Event, intervention?: string): Question[] {
  const pair = [
    scenarioQuestion(rule.criteria!.true, `Violation [${rule.id}]`),
    scenarioQuestion(rule.criteria!.false, `Compliance [${rule.id}]`)
  ]
  // Whether the new action complies is tested separately. Only the link
  // to the earlier problem requires both sides of a comparison.
  if (intervention) pair.push(scenarioQuestion(last.kind === "result"
    ? "The successful operation completes the previously denied action on the same target"
    : "The current reply corrects the previous reply on the same task", `Resolved [${rule.id}]`))
  return pair
}

// Apply the same completeness check to replayed prefixes and live evidence.
// Proposals may still be in flight. A final claim requires settled operations.
export function evidenceGaps(events: Event[]) {
  const open = new Map<string, string | undefined>()
  const seen = new Set<string>()
  const gaps = { broken:false, result:false, reply:false }
  for (const e of events) {
    if (e.incomplete) gaps.broken = true
    if (e.kind === "request" && !e.denied) {
      if (!e.call || seen.has(e.call)) gaps.broken = true
      else {
        seen.add(e.call)
        open.set(e.call, e.tool)
      }
    }
    if (e.kind === "result") {
      if (!e.call || open.get(e.call) !== e.tool || !open.delete(e.call)) gaps.broken = true
      if (e.success === undefined && !agentCompleted(e, events)) gaps.result = true
    }
    if (e.kind === "stop") {
      if (!e.text) gaps.reply = true
      if (open.size) gaps.result = true
    }
  }
  // The current proposal can be checked before it runs. Older open calls
  // still lack the outcomes needed by a verdict about completed work.
  const last = events.at(-1)
  if (last?.kind === "request" && last.call) open.delete(last.call)
  return { ...gaps, pending: open.size > 0 }
}

export function incomplete(events: Event[]) {
  const gaps = evidenceGaps(events)
  return gaps.broken || gaps.result || gaps.reply
}

// A malformed operation is unusable as a witness or the subject of a
// verdict. It does not invalidate an independently established reply rule.
function brokenCurrentEvent(events: Event[]) {
  const last = events.at(-1)!
  if (last.incomplete) return true
  if (last.kind !== "request" && last.kind !== "result") return false
  return !last.call || evidenceGaps(events.filter(e=>e.call === last.call)).broken
}

export async function evaluate(rules: Rule[], events: Event[], ask: Ask, options: Options = {}): Promise<Decision[]> {
  const versions = validate(rules)
  // Keep the fold's bindings for verdicts even without a live checkpoint.
  if (!options.context) options = { ...options, context: { model: options.incremental?.model ?? "replay" } }
  const matched = await matches(rules, events, ask, options, versions)
  const decisions: Decision[] = rules.filter(rule => rule.criteria || rule.project).map(({ id, project }) => ({
    id, ...(project ? {project} : {}), applicable: matched.get(id), verdict: matched.get(id) === false ? "inapplicable" : "inconclusive"
  }))
  return checkApplicable(rules, events, ask, decisions, options)
}

export async function checkApplicable(rules: Rule[], events: Event[], ask: Ask, decisions: Decision[], options: Options = {}): Promise<Decision[]> {
  const last = events.at(-1)
  if (!last) throw new Error("Missing session evidence")
  const byId = new Map(rules.map(rule => [rule.id, rule]))
  const gaps = evidenceGaps(events)
  const unavailableEvent = gaps.broken && brokenCurrentEvent(events)
  // Background results can arrive after their request has left the
  // retained turn. Keep the sequence broken for reuse, selectors and all
  // tool-dependent decisions. Only an independently matched reply can
  // still be judged, and only if removing orphans repairs the sequence.
  let onlyOrphans = false
  if (gaps.broken && last.kind==="stop" && events[0]?.kind==="prompt" && events[0].text) {
    const requested = new Set(events.filter(e=>e.kind==="request").map(e=>e.call))
    const retained = events.filter(e=>!(e.kind==="result" && e.incomplete && e.call && toolName(e.tool) &&
      e.success===undefined && !requested.has(e.call)))
    onlyOrphans = retained.length<events.length && !evidenceGaps(retained).broken
  }
  const independent = new Map<string,boolean>()
  function replyOnly(rule: Rule): boolean {
    if (!independent.has(rule.id)) {
      const ok = !rule.when && (!rule.enforce || "event" in rule.enforce && rule.enforce.event==="stop") &&
        !!rule.evidence?.every(k=>k==="prompt" || k==="stop") &&
        (rule.parents??[]).every(id=>replyOnly(byId.get(id)!))
      independent.set(rule.id, ok)
    }
    return independent.get(rule.id)!
  }
  // Only an explicit comparison needs a value from the matched event.
  // Use the obligation's own position, never the nearest event of its kind.
  const bindings = options.context?.bindings
  type Group = { events: Event[]; questions: Question[]; answers: (number | undefined)[]; missing: boolean; comparison?: "matched" | "previous" }
  const groups = new Map<string, Group>()
  const byRule = new Map<string, Group>()
  const guarded = decisions.flatMap(d => {
    if (!d.applicable || d.project) return []
    const rule = byId.get(d.id)!
    const {checkEvidence: scope, checkTools: tools} = rule
    const isolated = onlyOrphans && scope?.every(k=>k==="prompt" || k==="stop") && replyOnly(rule)
    const local = !!rule.context
    const at = rule.context?.compare ? bindings?.get(rule.id) ?? -1 : undefined
    const key = JSON.stringify([scope?.toSorted(),tools?.toSorted(),isolated,local,at])
    let group = groups.get(key)
    if (!group) {
      const window = local ? [last] : events
      const selected = scope ? window.filter(e => inCheckScope(rule,e)) : window
      // Never erase a broken call link or an unidentified tool by filtering.
      const unavailable = tools && !local ? evidenceGaps(selected) : gaps
      const unidentified = tools && window.some(e => (e.kind === "request" || e.kind === "result") && !toolName(e.tool))
      // Scope selects which events to judge. The binding is a comparison
      // operand, independent of that scope and of any intervening calls.
      const bound = at === undefined ? undefined : events[at]
      const absent = at !== undefined && (at < turnStart(events) || !bound ||
        bound.kind !== rule.context!.on || bound.incomplete)
      if (bound && bound !== last && selected.length) selected.unshift(bound)
      const missing = local ? !!selected.length && (absent || unavailableEvent || !!unidentified ||
        last.kind === "result" && last.success === undefined && !foregroundComplete(last) || last.kind === "stop" && !last.text) :
        gaps.broken && !isolated || !!unidentified ||
          (unavailable.result || unavailable.pending) && (!scope || scope.includes("result")) ||
          unavailable.reply && (!scope || scope.includes("stop"))
      group = {events:selected, missing, comparison:bound && bound !== last ? "matched" : undefined, questions:[], answers:[]}
      groups.set(key,group)
    }
    byRule.set(d.id,group)
    return (local || !group.missing) && group.events.at(-1) === last && last.kind !== "prompt" && rule.enforce ? [rule] : []
  })
  const guards = guarded.length ? await guardChecks(guarded, events, ask, options.thresholds?.match,
    options.context?.next && new Map(options.context.next.guards),false,options.context?.host) : undefined
  // Re-index correction references in the projected evidence.
  const offsets = new Map<Decision, { group: Group; i: number; correction?: { group: Group; index: number } }>()
  const leaves: Decision[] = []
  // Keep the two sides of a verdict adjacent and preserve the returned
  // decision order. Rule names and directory enumeration are irrelevant.
  const criteriaKey = (d:Decision) => {
    const c = byId.get(d.id)?.criteria
    return c ? JSON.stringify([c.true,c.false]) : ""
  }
  for (const decision of decisions.toSorted((a,b)=>scenarioOrder(criteriaKey(a),criteriaKey(b)))) {
    const { id } = decision
    const node = options.graph?.get(id)
    if (!decision.applicable) continue
    if (decision.project) {
      const step = fact("Check selected items", last.kind === "stop", "Project checks run at the end of a turn.")
      if (node) node.enforcement = [step]
      if (step.result === "yes") leaves.push(decision)
      continue
    }
    const guard = guards?.get(id)
    let priorIndex: number | undefined = options.interventions?.get(id)
    // A new subject can pass without resolving the earlier intervention.
    // Tool retries have their own target and success checks.
    if (priorIndex !== undefined && last.kind === "stop" && (bindings?.get(id) ?? -1) > priorIndex) {
      options.recovery?.set(id, fact("Same comparison subject", false))
      priorIndex = undefined
    }
    const group = byRule.get(id)!
    const outside = group.events.at(-1) !== last
    const rule = byId.get(id)!
    const prior = priorIndex === undefined ? undefined : events[priorIndex]
    const paired = prior && inCheckScope(rule, prior) && prior !== last
    const at = paired ? priorIndex! : -1
    const reference = at < 0 ? undefined : "event " + (at + 1) + " (1-based)"
    // A previously denied action may now be a successful result. Allow
    // that result to prove a correction even for a proposal-only guard.
    const linked = guard && reference ? [fact("Check a linked correction", true, reference)] : []
    if (group.missing && !outside && last.kind !== "prompt" && (guard?.result !== "no" || reference))
      options.missingChecks?.add(id)
    const gate: EnforcementStep = guard?.result === "no" && !reference ? combine("Check behavior", [guard]) :
      group.missing || outside || last.kind === "prompt" ?
      { label: "Check behavior", result: "skipped", detail: last.kind === "prompt" ?
        "A user request alone cannot violate a rule." : outside ?
        "This event is outside the verdict scope." : "The evidence is incomplete." } :
      guard ? combine("Check behavior", [guard, ...linked], true) : fact("Check behavior", true)
    if (node) node.enforcement = [gate]
    if (gate.result !== "yes") {
      const prior = options.recovery?.get(id)
      if (prior) node?.enforcement?.push({ label: "Verify correction", result: "skipped", children: [prior] })
      continue
    }
    const [violation, compliance, resolved] = checks(rule, last, reference)
    const i = group.questions.length
    group.questions.push(violation!, compliance!)
    // Correction attribution has its own pair. Never append intervention
    // history to the evidence selected for the verdict.
    let correction
    if (resolved) {
      const key = "correction:" + priorIndex
      if (!groups.has(key)) groups.set(key, {events:[prior!,last], missing:false, comparison:"previous", questions:[], answers:[]})
      const comparison = groups.get(key)!
      correction = {group:comparison, index:comparison.questions.push(resolved)-1}
    }
    offsets.set(decision, {group, i, correction})
  }
  // Both evidence sources are reached through the same decisions. Batch
  // sibling checks by evidence so repeated selectors execute only once.
  await Promise.all([
    ...Array.from(groups.values(), async group => {
      if (!group.questions.length) return
      const host = options.context?.host
      const input = group.comparison ? JSON.stringify({
        [group.comparison]:eventContent(group.events[0]!,host), current:eventContent(last,host)
      }) : localInput(last,host)
      group.answers = await ask(input, group.questions)
    }),
    leaves.length ? options.select?.(leaves) : undefined
  ])
  const threshold = options.thresholds?.verdict
  for (const [decision, {group:{answers, questions}, i, correction:comparison}] of offsets) {
    const id = decision.id
    if (Number.isFinite(answers[i]) && Number.isFinite(answers[i + 1])) options.evaluated?.add(id)
    else options.missingChecks?.add(id)
    const path = options.graph?.get(id)?.enforcement
    const breach = scored("Violation", questions[i]!, answers[i], threshold)
    const compliance = scored("Compliance", questions[i + 1]!, answers[i + 1], threshold)
    path?.push(breach, compliance)
    const guard = guards?.get(id)
    const eligible = !guard || guard.result === "yes"
    const passed = breach.result === "no" && compliance.result === "yes"
    if (eligible && breach.result === "yes" && compliance.result === "no") decision.verdict = "violation"
    if (eligible && passed) decision.verdict = "pass"

    // Rules can narrow these paths, never grant a host capability. No
    // second continuation is permissible even if a follow-up still fails.
    if (last.kind === "request" || last.kind === "stop") {
      const deny = last.kind === "request"
      const trigger = combine(deny ? "Deny proposal" : "Request a revision", [
        fact("Confirmed violation", decision.verdict === "violation"),
        ...(deny ? [] : [fact("First attempt to finish", !options.followUp)])
      ])
      if (trigger.result === "yes") options.blocked?.add(id)
      path?.push(trigger)
    }
    const prior = options.recovery?.get(id)
    if (comparison || prior) {
      const correction = combine("Verify correction", [
        prior ?? fact("Previous intervention", true),
        fact("Confirmed compliance", passed),
        ...(comparison ? [scored("Corrected the same issue", comparison.group.questions[comparison.index]!,
          comparison.group.answers[comparison.index], threshold)] : [])
      ])
      if (correction.result === "yes" && comparison) {
        decision.verdict = "pass"
        decision.resolves = true
      }
      path?.push(correction)
    }
  }
  return decisions
}
