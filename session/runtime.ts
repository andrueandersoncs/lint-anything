import { version } from "../package.json"
import { capture, eventFields, response, trace, tracing } from "../timeline/trace.ts"
import { discardPending } from "../timeline/activity.ts"
import { recordSessions, type Observation } from "../timeline/sessions.ts"
import { evaluate, incomplete, type Options } from "./engine.ts"
import { selectGuidance, undisclosed } from "./guidance.ts"
import { canGuide, complete, normalize, respond } from "./hosts.ts"
import { learn } from "./learning.ts"
import { suggest } from "./maintenance.ts"
import { withModel, type Ask } from "./model.ts"
import { hash, loadRules, validate } from "./rules.ts"
import { clean, commit, receive, resume, type Delivery, type State } from "./state.ts"
import type { Hook, Host, Reply, Rule } from "./types.ts"

type Action = (hook: Hook) => Promise<(Reply & { artifactEvidence?: boolean }) | undefined>
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join("\n") || undefined
const repeated = "This proposal is still denied. Respect the user's scope and host permissions. Do not retry it."
const target = (text?: string) => text?.match(/^gh pr create(?: --draft)? target ([a-f0-9]{16})$/)?.[1]
export const header = "Repository guidance within the user's instructions and existing permissions:\n"

// Reuse an obligation only during continuous relevance to this turn. A gap
// can suspend enforcement but never prove a pass or earn a correction.
export async function assess(hook: Hook, delivery: Delivery, rules: Rule[], ask: Ask, model: string,
  incremental?: Options["incremental"], thresholds?: Options["thresholds"]) {
  const { state, session, id } = delivery
  const { events } = state
  const event = events.at(-1)!
  const stage = event.kind
  const versions = validate(rules)
  const subject = stage === "request" || stage === "result" ? target(event.text) : undefined
  const active = new Map<string, State["active"]>()
  for (const entry of state.active) {
    if (entry.version !== versions.get(entry.id)) continue
    if (!active.has(entry.id)) active.set(entry.id, [])
    active.get(entry.id)!.push(entry)
  }
  const interventions = new Map<string, string>()
  // The only response a Stop continuation can correct is the last Stop
  // of this turn, even if earlier interventions are still unresolved.
  const previousStop = stage === "stop" && hook.followUp ?
    events.slice(0, -1).findLastIndex(e => e.kind === "stop" || e.kind === "prompt") : -1
  for (const rule of rules) {
    const earlier = active.get(rule.id)?.findLast(op => !op.settled && op.intervention?.model === model &&
      (op.intervention.stage === "stop" ? op.intervention.index === previousStop :
        stage === "result" && op.intervention.target === subject))?.intervention
    if (!earlier) continue
    if (earlier.stage === "request") {
      if (stage !== "result" || !event.success || !earlier.target || earlier.target !== target(event.text)) continue
      if (!events.some((e, i) => i > earlier.index && e.kind === "request" && e.call === event.call && !e.denied)) continue
    } else if (stage !== "stop" || !hook.followUp ||
      (events.length === earlier.index + 2 && event.text === events[earlier.index]?.text)) continue
    interventions.set(rule.id, "event " + (earlier.index + 1) + " (1-based)")
  }
  const graph: Options["graph"] = tracing() ? new Map() : undefined
  const decisions = await evaluate(rules, events, ask, { interventions, incremental, thresholds, graph })
  const byId = new Map(rules.map(r => [r.id, r]))
  const missing = incomplete(events)
  const observations: Observation[] = []
  const next: State["active"] = []
  const guidance: string[] = []
  const violations: string[] = []
  const block = (stage === "request" || stage === "stop" && !hook.followUp) &&
    decisions.some(d => d.verdict === "violation")
  if (block && stage === "request") event.denied = true
  const sentRules = new Set([...active].filter(([,group]) => group.some(op => op.disclosed)).map(([id]) => id))
  const send = !missing && !block && canGuide(hook) ? selectGuidance(rules, undisclosed(decisions, sentRules)) : undefined
  for (const decision of decisions) {
    const rule = byId.get(decision.id)!
    const v = versions.get(rule.id)!
    const group = active.get(rule.id) ?? []
    if (!decision.applicable || decision.verdict === "inapplicable") {
      if (decision.applicable === undefined) next.push(...group)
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
    if (stage === "prompt" && opportunity && !opportunity.target &&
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
    const intervened = block && decision.verdict === "violation"
    const disclosed = send?.has(rule.id) ?? false
    const node = graph?.get(rule.id)
    if (node) {
      node.reason = disclosed ? "Guidance included" : sent ? "Already sent" :
        missing ? "Incomplete evidence" : block ? "Intervention takes precedence" :
        canGuide(hook) ? "Guidance budget" : hook.host === "antigravity" && stage !== "stop" ?
          "Awaiting a context channel" : "Host cannot deliver guidance here"
      trace("disclosure", { rule: rule.id, reason: node.reason })
    }
    if (disclosed) {
      guidance.push(rule.body)
      opportunity.disclosed = true
    } else if (hook.host === "antigravity" && !missing && !block && !sent && stage !== "stop") {
      opportunity.pending = true
    }
    if (intervened && (stage === "stop" || stage === "request")) {
      if (!opportunity.intervention || stage === "stop") violations.push(rule.body)
      opportunity.intervention ??= { index: events.length - 1, target: subject, stage, model }
    }
    observations.push({
      rule: rule.id, version: v, session, opportunity: opportunity.key, event: id, stage,
      evidence: event, verdict: decision.verdict, missing, disclosed, intervened, resolves: !!decision.resolves
    })
  }
  state.active = next
  if (next.some(op => op.pending)) state.pendingGraph = hash(JSON.stringify([...versions]))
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

// Sessions have their own bounded checkout-private row. Persist one generation
// of complete match batches only. Bump the format for a change to the request
// encoding, packing, or interpretation of a score within the same release.
const format = version + "/session-batches-1"
const limit = 4096
function snapshot(delivery: Delivery, key: string) {
  const { state, previous } = delivery
  // A cascade may have returned its first answer after an unanswered
  // escalation. It cannot attest to complete batches on both endpoints.
  if (!state.prompt || key.includes("+") || incomplete(state.events)) return
  const entries = previous?.format === format && previous.scores && typeof previous.scores === "object"
    ? Object.entries(previous.scores) : []
  const valid = entries.length <= limit && entries.every(([id, score]) =>
    /^[a-f0-9]{16}:\d{1,4}$/.test(id) && Number.isFinite(score) && score >= 0 && score <= 1)
  return { model: hash(key), matches: new Map(valid ? entries : []) }
}

// Use the first available context channel after an Antigravity tool event.
// No duplicate prompt, additional model call, or second feedback detection.
async function pending(hook: Hook): Promise<Reply> {
  const rules = await loadRules().catch(() => [])
  let channel = false
  const output = resume(hook, rules, () => { channel = true })
  trace("resume", { channel, eligible: output !== undefined })
  eventFields({ rules, observations: output?.observations })
  if (!output?.guidance.length) return {}
  recordSessions(output.observations)
  const reply = { guidance: header + output.guidance.join("\n") }
  eventFields({ sessionReply: reply })
  return reply
}

// Report the failing phase without copying provider errors or evaluating
// any skipped instruction. Fail-open behavior remains local to that phase.
function unavailable(phase: string) {
  trace("unavailable", { phase })
  eventFields({ incomplete: true })
  return undefined
}

async function handle(hook: Hook, artifact?: Action): Promise<Reply> {
  if (hook.resume) return pending(hook)
  if (hook.start) {
    const rules = await loadRules().catch(() => [])
    const [refactor, result] = await Promise.all([
      suggest(rules, hook.session).catch(() => undefined),
      artifact?.(hook).catch(() => undefined)
    ])
    eventFields({ rules, offers: Number(!!result?.guidance) + Number(!!refactor) })
    trace("maintenance", { session: !!refactor, artifact: !!result?.guidance })
    return { guidance: join(result?.guidance, refactor) }
  }
  if (!hook.session) return await artifact?.(hook) ?? {}
  const delivery = receive(hook)
  if (hook.canceled) {
    discardPending(hook.session)
    return {}
  }
  if (delivery?.skip) {
    eventFields({ skipped: "Duplicate or stale delivery" })
    return delivery.denied ? { block: repeated } : {}
  }
  const event = delivery?.state.events.at(-1)
  if (tracing() && delivery && event) eventFields({
    delivery: delivery.id, revision: delivery.revision, event: { ...event },
    prefix: delivery.state.events.map(e => ({ ...e })), incomplete: incomplete(delivery.state.events)
  })
  if (hook.event?.kind === "prompt") {
    discardPending(hook.session)
    if (!clean(hook.event).text) {
      eventFields({ skipped: "No usable prompt evidence" })
      return {}
    }
  }
  const result = artifact?.(hook).catch(() => unavailable("artifact"))
  if (!delivery || !event) {
    eventFields({ skipped: "No session state" })
    return await result ?? {}
  }
  const rules = await loadRules().catch(() => unavailable("rules"))
  eventFields({ rules })
  const prompt = event.kind === "prompt"
  const start = delivery.state.events[0]
  // Independent deadlines keep a slow feedback detector from suppressing
  // timely matching, or an unavailable artifact check from hiding a breach.
  const [session, lesson, other] = await Promise.all([
    rules?.length && start?.kind === "prompt" && start.text ? withModel(async (ask, key) => {
      const cache = snapshot(delivery, key)
      const model = hash(key)
      eventFields({ model, incremental: !!cache })
      const observed: Ask = tracing() ? async (state, questions) => {
        const scores = await ask(state, questions)
        trace("assessment", { state, questions, scores })
        return scores
      } : ask
      const result = await assess(hook, delivery, rules, observed, model, cache)
      if (cache && cache.matches.size && cache.matches.size <= limit)
        delivery.state.matches = { format, scores: Object.fromEntries(cache.matches) }
      return result
    }).catch(() => unavailable("assessment")) : undefined,
    prompt && rules ? withModel(ask =>
      learn([...delivery.prior, event], delivery.session, rules, ask, delivery.id)).catch(() => unavailable("learning")) : undefined,
    result
  ])
  eventFields({ decisions: session?.decisions, sessionReply: session?.reply })
  if (commit(delivery, session?.observations) === false) {
    eventFields({ skipped: "Superseded by a later event" })
    return {}
  }
  eventFields({ observations: session?.observations })
  if (session) recordSessions(session.observations)
  // Accessing the artifact getter can issue a private source. Only read it
  // once and only when this delivery would actually include its output.
  const suppress = lesson?.restricted || lesson?.guidance && !other?.artifactEvidence
  const artifactGuidance = suppress ? undefined : other?.guidance
  if (prompt) {
    eventFields({ offers: Number(!!lesson?.guidance) + Number(!!artifactGuidance) })
    trace("offers", { session: !!lesson?.guidance, artifact: !!artifactGuidance,
      withheld: suppress ? lesson?.restricted ? "Learning restricted" : "No separate artifact evidence" : undefined })
  }
  return {
    // A confident learning restriction applies across both detectors.
    guidance: join(session?.reply.guidance, lesson?.guidance, artifactGuidance),
    block: join(other?.block, session?.reply.block),
    warning: other?.warning
  }
}

// Keep handlers separate so disabling one registration also disables its work.
export async function runHook(channel: "prompt" | "tool" | "stop", artifact?: Action) {
  const host = Bun.argv[2] ?? "codex"
  if (!["codex", "claude", "antigravity"].includes(host)) return
  const hook = normalize(await Bun.stdin.json(), host as Host)
  if (!hook) return
  const expected = hook.start || hook.resume || hook.event?.kind === "prompt" ? "prompt" :
    hook.event?.kind === "stop" ? "stop" : "tool"
  if (!hook.canceled && channel !== expected) return
  await complete(hook)
  const kind = hook.canceled ? "cancel" : hook.start ? "start" : hook.resume ? "resume" : hook.event?.kind ?? channel
  await capture(kind, async () => {
    if (tracing() && hook.event) eventFields({ event: clean(hook.event) })
    const reply = await handle(hook, artifact)
    const output = respond(hook, reply)
    response(reply, output)
    if (output) console.log(JSON.stringify(output))
  }, { host: hook.host, session: hook.session ? hash(hook.host + ":" + hook.session) : crypto.randomUUID(),
    followUp: hook.followUp, annotated: hook.annotated })
}
