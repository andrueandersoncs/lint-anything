// Eval-only. The production matcher receives only one prefix at a time.
// Expectations and historical outcomes never enter a model request.
import { assess, header, repeated } from "../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../session/compatibility.ts"
import { guardChecks } from "../../../session/enforcement.ts"
import { incomplete } from "../../../session/engine.ts"
import { canGuide, respond } from "../../../session/hosts.ts"
import { verifyEvents } from "../../../session/learning-store.ts"
import type { Ask } from "../../../session/model.ts"
import { hash, validate } from "../../../session/rules.ts"
import { advance, clean, type State } from "../../../session/state.ts"
import type { Event, Rule } from "../../../session/types.ts"
import type { Observation } from "../../../timeline/sessions.ts"

export type Step = {
  event: Event
  applies: string[]
  disclose?: string[]
  verdict?: Record<string, "pass" | "violation">
  block?: string[]
  resolves?: Record<string, number> // 1-based event with the original intervention
}
export type Journey = { id: string; family: string; steps: Step[] }
const instructions = (rules: Rule[]) => rules.filter(r => r.criteria).map(r => r.id)
const empty = (): State => ({ events: [], seen: [], active: [] })

// Family labels are supplied by the independent author. Also reject
// copied task prompts even if someone gave them a fresh family name.
export function separate(development: Journey[], holdout: Journey[]) {
  if (!development.length || !holdout.length) throw Error("Missing development or holdout set")
  const task = (j: Journey) => j.steps[0]?.event.text?.toLowerCase().replace(/\s+/g," ").trim()
  const ids = new Set(development.map(j => j.id))
  const families = new Set(development.map(j => j.family))
  const prompts = new Set(development.map(task))
  for (const j of holdout) {
    if (ids.has(j.id) || families.has(j.family) || !task(j) || prompts.has(task(j)))
      throw Error("Held-out case overlaps development " + j.id)
  }
}

// All semantic guards are positive predicates. Granting them all is an
// optimistic bound, never a claim that any actual model would agree.
// Use the real entry and enforcement guard evaluator, but omit semantic
// competition and compatibility. Any one structurally open parent suffices.
export async function unreachable(rules: Rule[], events: Event[], applies: string[], due: string[]) {
  const versions = validate(rules) // parent before child
  const optimistic: Ask = async (_, questions) => questions.map(() => 1)
  const entry = await guardChecks(rules.filter(r => r.when).map(r => ({ ...r, enforce: r.when })), events, optimistic)
  const enforcement = await guardChecks(rules.filter(r => r.enforce), events, optimistic)
  const byId = new Map(rules.map(r => [r.id, r]))
  const closed = new Map<string, string>()
  for (const id of versions.keys()) {
    const parents = byId.get(id)!.parents
    if (entry.get(id)?.result === "no") closed.set(id, id + " entry closed")
    else if (parents?.length && parents.every(p => closed.has(p)))
      closed.set(id, id + " via " + [...new Set(parents.map(p => closed.get(p)))].join(", "))
  }
  const errors: string[] = []
  for (const id of new Set([...applies, ...due])) {
    if (!byId.has(id)) errors.push(id + " absent")
    else if (closed.has(id)) errors.push(closed.get(id)!)
    else if (due.includes(id) && (events.at(-1)?.kind === "prompt" || enforcement.get(id)?.result === "no"))
      errors.push(id + " enforcement closed")
  }
  return errors
}

// Run before any model access. Each required leaf needs a clean first pass,
// a silent control, and a separate guided breach followed by its correction.
export async function preflight(rules: Rule[], journeys: Journey[], required = instructions(rules)) {
  validate(rules)
  if (!required.length || !journeys.length || rules.some(r => r.project))
    throw Error("Expected session instructions and labeled journeys")
  const leaves = new Set(instructions(rules))
  const errors: string[] = []
  const passed = new Set<string>(), corrected = new Set<string>()
  const ids = new Set<string>()
  if (!journeys.some(j => j.steps.every(s => !s.applies.length))) errors.push("Missing silent control")
  for (const { id, family, steps } of journeys) {
    if (!id || !family || ids.has(id) || !steps.length) throw Error("Missing or duplicate journey " + id)
    ids.add(id)
    const events = steps.map(({event, block}) =>
      event.kind === "request" && block?.length ? {...event, denied:true} : event)
    if (events[0]?.kind !== "prompt") throw Error("Missing initial prompt " + id)
    if (events.at(-1)?.kind !== "stop") errors.push(id + " missing final response")
    const state = empty()
    const calls = new Set<string>()
    let stopped = false, continuation = false
    const breached = new Set(steps.flatMap(s => Object.entries(s.verdict ?? {})
      .filter(([,v]) => v === "violation").map(([k]) => k)))
    for (const [i, step] of steps.entries()) {
      const at = id + " #" + (i + 1) + " "
      const { applies, disclose = [], block = [], verdict = {}, resolves = {} } = step
      const event = clean(events[i]!)
      // receive() suppresses duplicate delivery IDs, including previously
      // denied proposals, and accepts one continuation after a blocked Stop.
      if (event.kind === "request" && event.call) {
        if (calls.has(event.call)) errors.push(at + "duplicate request call ID")
        calls.add(event.call)
      }
      if (event.kind === "prompt") stopped = continuation = false
      if (event.kind === "stop") {
        if (stopped && (!continuation || block.length)) errors.push(at + "invalid Stop continuation")
        continuation = !stopped && !!block.length
        stopped = true
      }
      advance(state, event)
      if (incomplete(state.events) || event.kind === "prompt" && !event.text)
        errors.push(at + "incomplete evidence")
      // advance + incomplete validate the entire journey, including pending
      // requests and duplicate calls. Only the provenance of an injected
      // signal uses the separate, size-limited learning example validator.
      if (event.signals) {
        const request = state.events.find(e => e.kind === "request" && e.call === event.call)
        verifyEvents(event.kind === "prompt" ? [event] :
          [events[0], ...(request ? [request] : []), event])
      }
      if (step.event.denied) errors.push(at + "a denial is an output, label block instead")
      for (const list of [applies, disclose, block, Object.keys(verdict), Object.keys(resolves)]) {
        if (!Array.isArray(list) || list.length !== new Set(list).size ||
            list.some(k => !leaves.has(k) || !applies.includes(k))) throw Error(at + "invalid rule labels")
      }
      if (disclose.length && (block.length || !canGuide({ event, host:"claude", session:id })))
        errors.push(at + "no channel for guidance")
      if (block.some(k => verdict[k] !== "violation") ||
          block.length && event.kind !== "request" && event.kind !== "stop")
        errors.push(at + "invalid intervention")
      for (const k of Object.keys(verdict)) {
        if (verdict[k] === "pass" && !breached.has(k)) passed.add(k)
        else if (verdict[k] !== "pass" && verdict[k] !== "violation") errors.push(at + "invalid verdict")
      }
      for (const [k, from] of Object.entries(resolves)) {
        if (!Number.isInteger(from) || from > i || verdict[k] !== "pass" ||
            !steps[from-1]?.block?.includes(k) || !["stop","result"].includes(event.kind))
          errors.push(at + "invalid correction for " + k)
        else if (steps.slice(0,from-1).some(s => s.disclose?.includes(k))) corrected.add(k)
      }
      // A linked recovery can be assessed even when a proposal-only
      // enforcement guard is closed. The rule must still be applicable.
      const due = Object.keys(verdict).filter(k => !Object.hasOwn(resolves,k))
      for (const reason of await unreachable(rules, state.events, applies, due)) errors.push(at + reason)
    }
  }
  for (const k of required) {
    if (!leaves.has(k)) errors.push(k + " missing instruction")
    if (!passed.has(k)) errors.push(k + " missing first pass")
    if (!corrected.has(k)) errors.push(k + " missing guidance through linked correction")
  }
  return errors
}

type Value = boolean | string | number
export type Check = { key: string; expected: Value; actual: Value; input?: string }

export async function exercise(rules: Rule[], journeys: Journey[], ask: Ask, model: string,
  normalized = false, host: "claude" | "codex" = "claude",
  installedReviews?: Map<string, number[]>): Promise<Check[]> {
  const versions = validate(rules)
  const rows: Check[] = []
  const strict: Ask = async (state, questions) => {
    const scores = await ask(state, questions)
    if (scores.length !== questions.length || questions.some((_,i) => {
      const p = scores[i]
      return p === undefined || !Number.isFinite(p) || !(p >= 0 && p <= 1)
    })) throw Error("Missing or invalid model response")
    return scores
  }
  strict.model = ask.model
  for (const {id, steps} of journeys) {
    const input = hash(JSON.stringify(steps.map(s => s.event)))
    const state = empty()
    const session = hash(id)
    const incremental = {model, matches:new Map<string,number>()}
    const router = withCompatibility(strict, model, installedReviews ?? new Map())
    if (!installedReviews) await reviewCompatibility(rules, router)
    const pending = new Map<string, number>()
    const identity = (o: Observation) => JSON.stringify([o.session,o.rule,o.version,o.opportunity])
    let followUp = false
    for (const [i, step] of steps.entries()) {
      const eventId = hash(session + i)
      const event = normalized ? structuredClone(step.event) : clean(step.event)
      if (event.kind === "prompt") {
        followUp = false
        incremental.matches.clear()
      }
      advance(state, event)
      const hook = {event, host, session, followUp:event.kind === "stop" && followUp}
      const {reply, observations, decisions} = await assess(hook,
        {session, id:eventId, prior:[], revision:i+1, state}, rules, router, model, incremental)
      const output = respond(hook, reply) as {decision?:string; reason?:string; hookSpecificOutput?:{
        additionalContext?:string; permissionDecision?:string; permissionDecisionReason?:string
      }} | undefined
      const channel = output?.hookSpecificOutput
      const block = channel?.permissionDecision === "deny" || output?.decision === "block"
      const reason = channel?.permissionDecisionReason ?? output?.reason
      // The first intervention stays open across repeated denials. When
      // mixed with new violations only the new instructions are restated.
      const duplicate = (o: Observation) => event.kind === "request" &&
        steps[(pending.get(identity(o)) ?? 0)-1]?.event.kind === "request"
      const fresh = observations.some(o => o.intervened && !duplicate(o))
      if (event.kind === "stop") followUp = block
      const check = (name:string, expected:Value, actual:Value) =>
        rows.push({key:id + " #" + (i+1) + " " + name, expected, actual, input})
      const bodies = observations.filter(o => o.disclosed).map(o => rules.find(r => r.id === o.rule)!.body)
      const guidance = bodies.length ? header + bodies.join("\n") : undefined
      check("complete", true, !incomplete(state.events))
      check("host guidance", true, guidance === channel?.additionalContext && guidance === reply.guidance)
      check("host block", !!step.block?.length, block)
      if (event.kind === "request") check("denial", !!step.block?.length, !!event.denied)
      for (const rule of rules.filter(r => r.criteria)) {
        const k = rule.id, applies = step.applies.includes(k)
        const d = decisions.find(d => d.id === k)
        const o = observations.find(o => o.rule === k)
        const linked = o?.resolves ? pending.get(identity(o)) : undefined
        check(k+" applies", applies, d?.applicable ?? "unknown")
        check(k+" disclosure", !!step.disclose?.includes(k), !!o?.disclosed)
        check(k+" verdict", step.verdict?.[k] ?? (applies ? "inconclusive" : "inapplicable"), d?.verdict ?? "missing")
        check(k+" intervention", !!step.block?.includes(k), !!o?.intervened)
        check(k+" correction", step.resolves?.[k] ?? 0, o?.resolves ? linked ?? "unlinked" : 0)
        check(k+" evidence", true, !!d && !!d.applicable === !!o &&
          !!d.resolves === !!o?.resolves && (!o || o.version === versions.get(k) &&
          o.session === session && o.event === eventId && d.verdict === o.verdict &&
          (!o.intervened || (duplicate(o) ? fresh || reason === repeated : !!reason?.includes(rule.body)))))
        if (o?.resolves) pending.delete(identity(o))
        if (o?.intervened && o.verdict === "violation" && block && !pending.has(identity(o)))
          pending.set(identity(o), i + 1)
      }
    }
  }
  return rows
}

export function report(rows: Check[], previous?: Check[]) {
  const reference = new Map(previous?.map(r => [r.key,r]))
  if (!rows.length || new Set(rows.map(r => r.key)).size !== rows.length ||
      previous && (reference.size !== previous.length || rows.length !== previous.length))
    throw Error("Missing or duplicate checkpoints")
  let lost = 0, gained = 0, failed = 0
  for (const {key,actual,expected,input} of rows) {
    const prior = reference.get(key)
    if (previous && (!prior || prior.expected !== expected || prior.input !== input))
      throw Error("Unpaired evidence or expectation " + key)
    if (actual !== expected) {
      failed++
      if (prior?.actual === expected) lost++
      console.log(prior?.actual === expected ? "LOST" : "FAIL", key, "expected", expected, "received", actual)
    } else if (prior && prior.actual !== expected) {
      gained++
      console.log("RECOVERED", key)
    }
  }
  console.log({checkpoints:rows.length, failed, lost, gained})
  return !failed
}
