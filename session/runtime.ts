import { discardPending } from "../timeline/activity.ts"
import { recordSessions, type Observation } from "../timeline/sessions.ts"
import { evaluate, incomplete, type Options } from "./engine.ts"
import { canGuide, complete, normalize, respond } from "./hosts.ts"
import { learn } from "./learning.ts"
import { withModel, type Ask } from "./model.ts"
import { hash, loadRules, validate } from "./rules.ts"
import { clean, commit, receive, type Delivery, type State } from "./state.ts"
import type { Hook, Host, Reply, Rule } from "./types.ts"

type Action = (hook: Hook) => Promise<(Reply & { artifactEvidence?: boolean }) | undefined>
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join("\n") || undefined
const repeated = "This proposal is still denied. Respect the user's scope and host permissions. Do not retry it."
const target = (text?: string) => text?.match(/ target ([a-f0-9]{16})$/)?.[1]

// Reuse an obligation only during continuous relevance to this turn. A gap
// can suspend enforcement but never prove a pass or earn a correction.
export async function assess(hook: Hook, delivery: Delivery, rules: Rule[], ask: Ask, model: string, incremental?: Options["incremental"]) {
  const { state, session, id } = delivery
  const { events } = state
  const event = events.at(-1)!
  const stage = event.kind
  const versions = validate(rules)
  const active = new Map(state.active.map(o => [o.id, o]))
  const interventions = new Map<string, string>()
  for (const rule of rules) {
    const previous = active.get(rule.id)
    if (!previous || previous.version !== versions.get(rule.id)) continue
    const earlier = previous.intervention
    if (!earlier || earlier.model !== model) continue
    if (earlier.stage === "request") {
      if (stage !== "result" || !event.success || !earlier.target || earlier.target !== target(event.text)) continue
      if (!events.some((e, i) => i > earlier.index && e.kind === "request" && e.call === event.call && !e.denied)) continue
    } else if (stage !== "stop" || !hook.followUp ||
      (events.length === earlier.index + 2 && event.text === events[earlier.index]?.text)) continue
    interventions.set(rule.id, "event " + (earlier.index + 1) + " (1-based)")
  }
  const decisions = await evaluate(rules, events, ask, { interventions, incremental })
  const byId = new Map(rules.map(r => [r.id, r]))
  const missing = incomplete(events)
  const observations: Observation[] = []
  const next: State["active"] = []
  const guidance: string[] = []
  const violations: string[] = []
  const block = (stage === "request" || stage === "stop" && !hook.followUp) &&
    decisions.some(d => d.verdict === "violation")
  if (block && stage === "request") event.denied = true
  let remaining = 4000
  for (const decision of decisions) {
    const rule = byId.get(decision.id)!
    const v = versions.get(rule.id)!
    const previous = active.get(rule.id)
    const current = previous?.version === v ? previous : undefined
    if (!decision.applicable || decision.verdict === "inapplicable") {
      if (current && decision.applicable === undefined) next.push(current)
      continue
    }
    const opportunity: State["active"][number] = current ?? { id: rule.id, version: v, key: hash(id + ":" + rule.id) }
    next.push(opportunity)
    const intervened = block && decision.verdict === "violation"
    const disclosed = !missing && !block && !opportunity.disclosed && canGuide(hook) && rule.body.length <= remaining
    if (disclosed) {
      remaining -= rule.body.length
      guidance.push(rule.body)
      opportunity.disclosed = true
    }
    if (intervened && (stage === "stop" || stage === "request")) {
      if (!opportunity.intervention || stage === "stop") violations.push(rule.body)
      opportunity.intervention ??= { index: events.length - 1, target: target(event.text), stage, model }
    }
    observations.push({
      rule: rule.id, version: v, session, opportunity: opportunity.key, event: id, stage,
      evidence: event, verdict: decision.verdict, missing, disclosed, intervened, resolves: !!decision.resolves
    })
  }
  state.active = next
  const reply: Reply = {
    guidance: guidance.length ? "Repository guidance within the user's instructions and existing permissions:\n" + guidance.join("\n") : undefined,
    block: !block ? undefined : !violations.length ? repeated :
      "Reconsider the " + (stage === "request" ? "proposed action" : "response") +
      " under these repository rules. Respect the user's latest instructions and permissions. " +
      "Correct only confirmed issues in scope. If unresolved, explain without retrying.\n" + violations.join("\n").slice(0, 4000)
  }
  return { reply, observations, decisions }
}

async function handle(hook: Hook, artifact?: Action): Promise<Reply> {
  if (hook.start) {
    const rules = await loadRules().catch(() => [])
    const roots = rules.filter(r => r.criteria && !r.parents?.length && !r.evidence).map(r => r.match)
    const refactor = new Set(roots).size < roots.length
      ? "Review repeated session matches with the lint-anything skill references/session.md refactor workflow. Preserve scope and respect read-only requests."
      : undefined
    const result = await artifact?.(hook).catch(() => undefined)
    return { guidance: join(result?.guidance, refactor) }
  }
  if (!hook.session) return await artifact?.(hook) ?? {}
  const delivery = receive(hook)
  if (hook.canceled) {
    discardPending(hook.session)
    return {}
  }
  if (delivery?.skip) return delivery.denied ? { block: repeated } : {}
  const event = delivery?.state.events.at(-1)
  if (hook.event?.kind === "prompt") {
    discardPending(hook.session)
    if (!clean(hook.event).text) return {}
  }
  const result = artifact?.(hook).catch(() => undefined)
  if (!delivery || !event) return await result ?? {}
  const rules = await loadRules().catch(() => undefined)
  const prompt = event.kind === "prompt"
  const start = delivery.state.events[0]
  // Independent deadlines keep a slow feedback detector from suppressing
  // timely matching, or an unavailable artifact check from hiding a breach.
  const [session, lesson, other] = await Promise.all([
    rules?.length && start?.kind === "prompt" && start.text ? withModel((ask, key) =>
      assess(hook, delivery, rules, ask, hash(key))).catch(() => undefined) : undefined,
    prompt && rules ? withModel(ask =>
      learn([...delivery.prior, event], delivery.session, rules, ask)).catch(() => undefined) : undefined,
    result
  ])
  if (commit(delivery) === false) return {}
  if (session) recordSessions(session.observations)
  return {
    guidance: join(session?.reply.guidance, lesson, lesson && !other?.artifactEvidence ? undefined : other?.guidance),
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
  const expected = hook.start || hook.event?.kind === "prompt" ? "prompt" :
    hook.event?.kind === "stop" ? "stop" : "tool"
  if (!hook.canceled && channel !== expected) return
  await complete(hook)
  const reply = await handle(hook, artifact)
  const output = respond(hook, reply)
  if (output) console.log(JSON.stringify(output))
}
