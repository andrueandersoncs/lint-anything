import { eventFields, trace, tracing } from "../timeline/trace.ts"
import type { Observation } from "../timeline/sessions.ts"
import { checkApplicable, evaluate, evidenceGaps, type Options } from "./engine.ts"
import { combine, fact, type EnforcementStep, type GuardScores } from "./enforcement.ts"
import { selectGuidance, undisclosed } from "./guidance.ts"
import { canGuide } from "./hosts.ts"
import type { Ask } from "./model.ts"
import { hash, validate } from "./rules.ts"
import { endCases, type Delivery, type State } from "./state.ts"
import type { Hook, Reply, Rule } from "./types.ts"

export type Review = "graph" | { criteria: string; binding?: number; guards?: GuardScores }

export const repeated = "This proposal is still denied. Respect the user's scope and host permissions. Do not retry it."
const target = (text?: string) => text?.match(/^gh pr create(?: --draft)? target ([a-f0-9]{16})$/)?.[1]
export const header = "Repository guidance within the user's instructions and existing permissions:\n"

// Reuse an obligation only during continuous relevance to this turn. A gap
// can suspend enforcement but never prove a pass or earn a correction.
export async function assess(hook: Hook, delivery: Delivery, rules: Rule[], ask: Ask, model: string,
  incremental?: Options["incremental"], thresholds?: Options["thresholds"], select?: Options["select"],
  review?: Review) {
  const { state } = delivery
  const credits: Observation[] = []
  // Revisit a confirmed retry at its original position. Never replay host
  // actions, selectors, disclosures or interventions. No subsequent evidence
  // can establish compliance at this point.
  if (!review) for (const index of delivery.recovered ?? []) {
    const event = state.events[index]
    if (event?.kind !== "result" || !event.success || !event.call) continue
    const subject = target(event.text)
    if (!subject) continue
    const pending = state.active.filter(o => !o.settled && o.target === subject &&
      o.intervention?.stage === "request" && o.intervention.index < index && o.intervention.model === model)
    if (!pending.length) continue
    const prefix = { ...state, events:state.events.slice(0,index+1), active:structuredClone(pending) }
    const retry = await evaluateDelivery({host:hook.host, session:hook.session, event},
      {...delivery, id:hash(delivery.session + ":receipt:" + event.call), state:prefix},
      rules, ask, model, undefined, thresholds, undefined, "graph")
    for (const observation of retry.observations) {
      if (!observation.resolves) continue
      const original = pending.find(o => o.key === observation.opportunity && o.version === observation.version)
      if (!original) continue
      original.settled = true
      credits.push({...observation,disclosed:false})
    }
  }
  const current = await evaluateDelivery(hook,delivery,rules,ask,model,incremental,thresholds,select,review)
  current.observations.unshift(...credits)
  return current
}

async function evaluateDelivery(hook: Hook, delivery: Delivery, rules: Rule[], ask: Ask, model: string,
  incremental?: Options["incremental"], thresholds?: Options["thresholds"], select?: Options["select"],
  review?: Review) {
  const { state, session, id } = delivery
  const { events } = state
  const event = events.at(-1)!
  const stage = event.kind
  const versions = validate(rules)
  const subject = stage === "request" || stage === "result" ? target(event.text) : undefined
  const active = new Map<string, State["active"]>()
  // Each new human turn starts a distinct contextual obligation. Retaining
  // a fact does not carry over the last disclosure or correction credit.
  const local = new Set(stage === "prompt" && !event.continuation ? rules.filter(r=>r.context).map(r=>r.id) : [])
  for (const entry of state.active) {
    if (entry.version !== versions.get(entry.id) || local.has(entry.id)) continue
    if (!active.has(entry.id)) active.set(entry.id, [])
    active.get(entry.id)!.push(entry)
  }
  const interventions = new Map<string, number>()
  const recovery = new Map<string, EnforcementStep>()
  // The only response a Stop continuation can correct is the last Stop
  // of this turn, even if earlier interventions are still unresolved.
  const previousStop = stage === "stop" && hook.followUp ?
    events.slice(0, -1).findLastIndex(e => e.kind === "stop" || e.kind === "prompt") : -1
  if (stage === "result" || previousStop >= 0) for (const [rule, group] of active) {
    const pending = group.flatMap(op => !op.settled && op.intervention?.model === model &&
      op.intervention.stage === (stage === "result" ? "request" : "stop") ? [op.intervention] : [])
    if (!pending.length) continue
    // A retry is a sibling of the violation, never a child of a condition
    // which the correction itself makes false. Preserve the earlier event.
    const earlier = pending.findLast(prior => stage === "result" ?
      !!subject && prior.target === subject : prior.index === previousStop) ?? pending.at(-1)!
    const prior = combine("Previous intervention", stage === "result" ? [
      fact("Same identified target", !!subject && earlier.target === subject),
      fact("Successful result", event.success === true),
      fact("Confirmed retry", events.some((e, i) =>
        i > earlier.index && e.kind === "request" && e.call === event.call && !e.denied))
    ] : [
      fact("Follow-up to the last response", earlier.index === previousStop),
      fact("New evidence or revised response", events.length !== earlier.index + 2 || event.text !== events[earlier.index]?.text)
    ])
    prior.detail = "Event " + (earlier.index + 1)
    recovery.set(rule, prior)
    if (prior.result === "yes") interventions.set(rule, earlier.index)
  }
  const graph: Options["graph"] = !review ? delivery.learningGraph ?? (tracing() ? new Map() : undefined) : undefined
  const priorities = new Map<string,number>()
  const blocked = new Set<string>()
  const missingChecks = new Set<string>()
  const evaluated = new Set<string>()
  const context: NonNullable<Options["context"]> = { model, host:hook.host, previous:state.context, live:delivery.live }
  const options = { context, missingChecks, evaluated, interventions, recovery, followUp: hook.followUp, blocked, incremental, thresholds,
    graph, priorities, select: review ? undefined : select }
  // Isolate the verdict axis using the author's applicability labels.
  // The subsequent combined review must pass with actual matching enabled.
  // Keep the full validated parent path, even for later, close and
  // default cases. Only the selected instruction receives a verdict.
  const isolated = typeof review === "object" ? review : undefined
  if (isolated?.binding !== undefined) context.bindings = new Map([[isolated.criteria,isolated.binding]])
  const decisions = isolated ? await checkApplicable(rules, events, ask,
    [{id:isolated.criteria, applicable:true, verdict:"inconclusive"}], options, isolated.guards) :
    await evaluate(rules, events, ask, options)
  // Only instructions have a disclosure lifecycle. Selected items use
  // stable item identities and the project confirmation ledger instead.
  const instructions = decisions.filter(d => !d.project)
  const byId = new Map(rules.map(r => [r.id, r]))
  const broken = evidenceGaps(events).broken
  const observations: Observation[] = []
  const next: State["active"] = []
  const block = blocked.size > 0
  if (context.next) state.context = context.next
  else delete state.context
  const obligations = new Set(context.next?.obligations?.map(([id])=>id))
  const guidance: string[] = []
  if (context.clarify && !broken && !block && canGuide(hook))
    guidance.push("Several questions are open. Ask which one the user meant before acting on this reply.")
  const violations: string[] = []
  if (block && stage === "request" && !review) event.denied = true
  const sentRules = new Set([...active].filter(([,group]) => group.some(op => op.disclosed)).map(([id]) => id))
  const send = !broken && !block && canGuide(hook) ?
    selectGuidance(rules, undisclosed(instructions, sentRules), id => priorities.get(id) ?? 0) : undefined
  for (const decision of instructions) {
    const rule = byId.get(decision.id)!
    const v = versions.get(rule.id)!
    const group = active.get(rule.id) ?? []
    if (!decision.applicable || decision.verdict === "inapplicable") {
      // An intervening result can fail this event's case without ending
      // a previously disclosed obligation for the rest of the turn.
      if (decision.applicable === undefined || obligations.has(rule.id)) {
        next.push(...group)
        // A prior disclosure can lose its entire route at Stop. Record the
        // gap on existing obligations without inventing a new match.
        if (stage === "stop" && missingChecks.has(rule.id)) {
          for (const op of group) if (!op.settled) observations.push({
            rule:rule.id,version:v,session,opportunity:op.key,event:id,stage,evidence:event,
            verdict:"inconclusive",missing:true,disclosed:false,intervened:false,resolves:false
          })
        }
      }
      continue
    }
    // A shared instruction is disclosed once, but each identifiable PR has
    // its own outcome and can be retried independently, in any order.
    const sent = sentRules.has(rule.id)
    const operation = subject && (decision.verdict !== "inconclusive" || group.some(op => op.target)) ? subject : undefined
    let opportunity = operation ? group.find(op => op.target === operation) :
      (previousStop >= 0 ? group.find(op => op.intervention?.stage === "stop" &&
        op.intervention.index === previousStop) : undefined) ?? group.at(-1)
    // A new requested response is a new opportunity, even when the same
    // writing convention remains in context throughout a conversation.
    if (stage === "prompt" && !event.continuation && opportunity && !opportunity.target &&
        (opportunity.settled || opportunity.intervention?.stage === "stop")) opportunity = undefined
    // A final-response violation needs its own follow-up. It cannot resolve
    // or replace a denied proposal for a particular object.
    if (stage === "stop" && !hook.followUp && decision.verdict === "violation") {
      const open = group.filter(o => !o.settled && !o.intervention)
      opportunity = open.length === 1 ? open[0] : undefined
    }
    if (operation && opportunity?.settled && stage === "request") {
      group.splice(group.indexOf(opportunity), 1)
      opportunity = undefined
    }
    if (!opportunity && operation) opportunity = group.find(op => !op.target && !op.intervention && !op.settled)
    if (!opportunity) {
      opportunity = { id: rule.id, version: v, key: hash(id + ":" + rule.id) }
      if (sent) opportunity.disclosed = true
      group.push(opportunity)
    }
    if (operation) opportunity.target = operation
    if (decision.resolves || decision.verdict === "pass" && (operation && stage === "result" && event.success ||
        stage === "stop" && !opportunity.target && !opportunity.intervention))
      opportunity.settled = true
    next.push(...group)
    const intervened = blocked.has(rule.id)
    const disclosed = send?.has(rule.id) ?? false
    const node = graph?.get(rule.id)
    if (node) {
      node.reason = disclosed ? "Guidance included" : sent ? "Already sent" :
        broken ? "Incomplete evidence" : block ? "Intervention takes precedence" :
        canGuide(hook) ? "Guidance budget" : hook.host === "antigravity" && stage !== "stop" ?
          "Awaiting a context channel" : "Host cannot deliver guidance here"
      trace("disclosure", { rule: rule.id, reason: node.reason })
    }
    if (disclosed) {
      guidance.push(rule.body)
      opportunity.disclosed = true
    } else if (hook.host === "antigravity" && !broken && !block && !sent && stage !== "stop") {
      opportunity.pending = priorities.get(rule.id) ?? true
    }
    if (intervened && (stage === "stop" || stage === "request")) {
      if (!opportunity.intervention || stage === "stop") violations.push(rule.body)
      opportunity.intervention ??= { index: events.length - 1, target: subject, stage, model }
    }
    observations.push({
      rule: rule.id, version: v, session, opportunity: opportunity.key, event: id, stage,
      evaluated: evaluated.has(rule.id),
      evidence: event, verdict: decision.verdict, missing: missingChecks.has(rule.id), disclosed, intervened, resolves: !!decision.resolves
    })
  }
  // Account for every previously active case, including a path which
  // closed before its scheduled check, and siblings sharing one rule.
  const reported = new Set(observations.map(o => o.opportunity))
  const retained = new Set(next.map(op => op.key))
  const ended = state.active.filter(op => !reported.has(op.key) && (stage === "stop" || !retained.has(op.key)))
  observations.push(...endCases(session, ended, id, stage))
  if (stage === "stop") for (const op of next) op.ended = true
  state.active = next
  // Resume delivers only session instructions. A change to a selector
  // cannot invalidate a pending message from an unrelated branch.
  if (next.some(op => op.pending)) state.pendingGraph = hash(JSON.stringify([...versions].filter(([id])=>!id.startsWith("@"))))
  const reply: Reply = {
    guidance: guidance.length ? header + guidance.join("\n") : undefined,
    block: !block ? undefined : !violations.length ? repeated :
      "Reconsider the " + (stage === "request" ? "proposed action" : "response") +
      " under these repository rules. Respect the user's latest instructions and permissions. " +
      "Correct only confirmed issues in scope. If unresolved, explain without retrying.\n" + violations.join("\n").slice(0, 4000)
  }
  if (graph) eventFields({ graph: [...graph.values()], versions: Object.fromEntries(versions) })
  return { reply, observations, decisions }
}
