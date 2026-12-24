import { outstanding, withCache } from "../timeline/private-cache.ts"
import type { Observation } from "../timeline/sessions.ts"
import { evidenceGaps, incomplete } from "./engine.ts"
import { selectGuidance } from "./guidance.ts"
import { historyBoundary, type History } from "./history-boundary.ts"
import { safeText, visibleText } from "./privacy.ts"
import { maxTraceBytes } from "../timeline/trace-size.ts"
import { hash, validate } from "./rules.ts"
import type { AgentStep, Event, Hook, Rule } from "./types.ts"

interface Opportunity {
  id: string
  version: string
  key: string
  target?: string
  settled?: boolean
  ended?: boolean
  disclosed?: boolean
  // Older pending disclosures stored true without a match score.
  pending?: true | number
  intervention?: { index: number; target?: string; model: string; stage: "request" | "stop" }
}

// Close only an existing obligation. An interruption, a withdrawn match
// or a changed rule is never a new match or a judgment about behavior.
export function endCases(session: string, active: Opportunity[], event: string, stage: Event["kind"]): Observation[] {
  return active.filter(op => !op.ended && !op.settled && !op.intervention).map(op => ({
    session, rule:op.id, version:op.version, opportunity:op.key, event, stage,
    evaluated:false, ended:true, verdict:"inconclusive", disclosed:false, intervened:false, resolves:false
  }))
}

export interface State {
  // Origin prompt ID -> position in the retained session. No new copy of
  // the message, token or practice is needed to check later restrictions.
  learningOrigins?: Record<string,number>
  // A prompt may be superseded before discovery finishes. Keep the first
  // unchecked position so its successor must account for every human turn.
  uncheckedLearning?: {from:number; host:Hook["host"]}
  learningPath?: string[]
  history?: History
  lastCommand?: string
  agentAssignments?: Record<string,AgentStep>
  unconfirmed?: Record<string,string> // fingerprinted call -> hashed host receipt ID
  checkingUntil?: number
  invitation?: import("./learning.ts").Lesson["invitation"]
  turn?: string
  prompt?: string
  context?: import("./context.ts").Checkpoint
  events: Event[]
  seen: string[]
  active: Opportunity[]
  pendingGraph?: string
  startSignals?: string[]
  matches?: { format: string; model?: string; scores: Record<string, number> }
  canceled?: boolean
  stopped?: boolean
  continued?: boolean
  restartOnPrompt?: boolean
}

export interface Delivery {
  session: string
  revision: number
  live?: boolean
  recovered?: number[]
  learningGraph?: Map<string,import("./engine.ts").Match>
  id: string
  state: State
  previousInvitation?: State["invitation"]
  prior: Event[]
  previous?: State["matches"]
}

export const learningGroup = (session:string) => "pending-learning:"+session

// A host may omit the assistant's final reply or an operation's status.
// Neither is a missing human instruction. A broken sequence, rewind or
// cancellation cannot substantiate what intervened between prompts.
export function learningPrompt(state: State) {
  if (state.prompt && !state.canceled && !state.restartOnPrompt && !evidenceGaps(state.events).broken)
    return state.prompt
}

export function clean(event: Event): Event {
  const { text, tool, call } = event
  // A visible reply can include Markdown examples. Only a human field
  // can initiate learning, and it still has the stricter quotation checks.
  if ((text && !(event.kind === "stop" ? visibleText(text) : safeText(text))) || (tool && !safeText(tool))) {
    return { kind: event.kind, incomplete: true }
  }
  return { ...event, call: call && hash(call) }
}

// Live and replayed prompts advance the same ordered session. A new turn
// resets Stop's allowance, not a still-relevant instruction or prior edit.
// Drop unusable history at the next prompt so gaps cannot disable all turns.
export function advance(state: State, event: Event, pendingLearning = false) {
  // Recheck learning eligibility on every human instruction. A steering
  // message can withdraw it without resetting any ongoing obligations.
  if (event.kind === "prompt") {
    delete state.learningPath
    delete state.learningOrigins
    delete state.uncheckedLearning
  }
  if (event.kind === "prompt" && !event.continuation) {
    if (!event.text || state.canceled || state.restartOnPrompt ||
        (state.context || pendingLearning ? evidenceGaps(state.events).broken : incomplete(state.events))) {
      delete state.context
      state.events = []
      state.active = []
    }
    delete state.unconfirmed
    delete state.agentAssignments
    delete state.restartOnPrompt
    state.canceled = state.stopped = state.continued = false
  }
  const { events } = state
  const request = (call: string | undefined) => events.find(e => e.kind === "request" && e.call === call)
  const settled = (call: string | undefined) => events.some(e => e.kind === "result" && e.call === call)
  if (event.kind === "result") {
    const proposal = request(event.call)
    const mismatch = event.text !== proposal?.text &&
      (event.text?.startsWith("gh pr create") || proposal?.text?.startsWith("gh pr create"))
    if (!event.call || !proposal || proposal.denied || proposal.tool !== event.tool || settled(event.call) || mismatch) {
      // An orphan can never be used to complete a future proposal.
      event.incomplete = true
      delete event.success
      delete event.text
      delete event.signals
    }
  }
  if (event.kind === "request" && (!event.call || settled(event.call))) event.incomplete = true
  // At Stop, evidenceGaps treats outstanding operations as missing
  // outcomes. The visible response itself can still be complete.
  events.push(event)
  // Retain the entire ordered prefix. The model adapter, after projecting
  // each rule's actual inputs, decides whether a question can be sent.
  // Bound local storage by the size of one replayable event. On overflow
  // preserve no partial history that could pass for a complete session.
  if (Buffer.byteLength(JSON.stringify(events)) > maxTraceBytes) {
    delete state.context
    delete state.learningOrigins
    delete state.uncheckedLearning
    state.events = [{ kind: event.kind, incomplete: true }]
    state.active = []
  }
}

// A proposed edit can predict a block but cannot change what the host
// actually did. Only an observed intervention can seed a later correction.
export function restoreIntervention(state: State, blocked: boolean, rules?: string[]) {
  const last = state.events.at(-1)!
  if (last.kind === "request") {
    if (blocked) last.denied = true
    else delete last.denied
  }
  for (const op of state.active) {
    if (op.intervention?.index === state.events.length - 1 && (!blocked || rules && !rules.includes(op.id)))
      delete op.intervention
  }
}

const fresh = (): State => ({ events: [], seen: [], active: [] })
type Row = { revision: number; state: string }

// SessionStart has no user request. Carry its observations to the first
// real prompt so that waivers and permissions have the last word.
export function rememberStart(hook: Hook, signals: string[]) {
  if (!hook.session || !signals.length) return
  const session = hash(hook.host + ":" + hook.session)
  withCache("create", db => {
    db.run("INSERT OR IGNORE INTO live VALUES (?,?,?,?)", [session, 0, Date.now() + 86_400_000,
      JSON.stringify({ ...fresh(), startSignals: signals })])
  })
}

// If another pre-action check is still deciding whether a tool may run,
// let it publish its denial before checking the next proposal. A permitted
// tool still needs its own result. Never wait for execution or hold a
// database lock during backoff. Prompts and cancellation can supersede us.
export async function receive(hook: Hook, proposalDeadline?: number) {
  let previous: {prompt?:string; turn?:string} | undefined
  let delay = 8
  for (;;) {
    const result = reserve(hook, previous, proposalDeadline)
    if (!result || !("wait" in result)) return result
    previous = result.wait
    await Bun.sleep(delay)
    delay = Math.min(64,delay*2)
  }
}

function reserve(hook: Hook, previousTurn?: Pick<State,"prompt"|"turn">, proposalDeadline?: number) {
  const session = hash(hook.host + ":" + hook.session)
  return withCache("create", db => {
    const row = db.query<Row, [string]>("SELECT revision,state FROM live WHERE id=?").get(session)
    let state: State = row ? JSON.parse(row.state) : fresh()
    const revision = (row?.revision ?? 0) + 1
    function save() {
      db.run("INSERT OR REPLACE INTO live VALUES (?, ?, ?, ?)",
        [session, revision, Date.now() + 86_400_000, JSON.stringify(state)])
    }
    const turn = hook.turn && hash(hook.turn)
    const boundary = historyBoundary(hook,state.history,!!state.events.length)
    if (boundary.stale) return { skip:true } as const
    const history = boundary.next
    const historyReset = boundary.reason
    if (historyReset) history.generation = hash(session+":history:"+revision)
    if (hook.canceled) {
      if (!turn || !state.turn || turn === state.turn) {
        const retired = endCases(session,state.active,hash(session+":cancel:"+revision),"prompt")
        state = { ...fresh(), history, seen: historyReset ? [] : state.seen, canceled: true, turn }
        save()
        return { skip:true, retired, historyReset } as const
      }
      return { skip: true } as const
    }
    const event = clean(hook.event!)
    if (previousTurn && (state.canceled || state.stopped || previousTurn.prompt !== state.prompt || previousTurn.turn !== state.turn))
      return {skip:true} as const
    // There is no verified mapping from the old checkpoint to an arbitrary
    // retained prefix. Retire existing cases, then start at the new prompt.
    // Both happen during the same reservation, before deduplication.
    const abandoned = historyReset ? state.active : []
    if (historyReset) state = fresh()
    state.history = history
    if (proposalDeadline && state.checkingUntil && Math.min(proposalDeadline,state.checkingUntil) > Date.now())
      return {wait:{prompt:state.prompt,turn:state.turn}} as const
    const prompt = event.kind === "prompt"
    const stop = event.kind === "stop"
    // Stop can be installed alone. Never mistake a generated local ID for a
    // host turn ID or disable artifact checks when there was no prompt hook.
    const different = turn && state.turn && turn !== state.turn
    // A late result is still stale after Stop. Only restart the fallback
    // when no prompt hook owns the current turn.
    if (!prompt && !hook.followUp && !state.prompt && !state.canceled &&
        (different || stop && !turn && !hook.id)) {
      state = { ...fresh(), history, seen: state.seen }
    }
    const fallback = prompt ? [turn ? "" : revision, event.text, ...(event.replyTo !== undefined ? [event.replyTo] : []), ...(event.annotations ? [event.annotations] : [])] :
      stop ? [state.prompt ?? turn ?? revision, !!hook.followUp] : event.call ?? revision
    const id = hash(JSON.stringify([session, turn, event.kind, hook.id ?? fallback,
      ...history.generation ? [history.generation] : []]))
    const duplicate = state.seen.includes(id) || (prompt && !hook.id && !turn &&
      state.events.at(-1)?.kind === "prompt" && state.events.at(-1)?.text === event.text && state.events.at(-1)?.replyTo === event.replyTo &&
      Bun.deepEquals(state.events.at(-1)?.annotations, event.annotations))
    if (duplicate || (!prompt && (state.canceled || (turn && state.turn && turn !== state.turn)))) {
      const denied = event.kind === "request" && state.events.some(e => e.call === event.call && e.denied)
      return { skip: true, denied } as const
    }
    // Consume only the routing label, even on an annotated reply where
    // previous prompt text is deliberately excluded from the evidence.
    const previousInvitation = prompt && !state.canceled && !state.restartOnPrompt &&
      !incomplete(state.events) ? state.invitation : undefined
    if (prompt) delete state.invitation
    let previousOrigins: State["learningOrigins"]
    const origin = prompt && learningPrompt(state)
    if (origin) {
      const pending = outstanding(db,learningGroup(session))
      const positions = {...state.learningOrigins, [origin]:state.events.findLastIndex(e=>e.kind==="prompt")}
      for (const [origin,position] of Object.entries(positions)) {
        if (pending.has(origin) && state.events[position]?.kind==="prompt")
          (previousOrigins ??= {})[origin] = position
      }
    }
    let prior: Event[] = []
    // Take the scores out of the row on reservation. A timeout, crash or
    // overlapping delivery leaves a cold traversal, never a stale snapshot.
    const previous = prompt && (state.canceled || state.restartOnPrompt || incomplete(state.events))
      ? undefined : state.matches
    delete state.matches
    delete state.pendingGraph
    for (const op of state.active) delete op.pending
    if (prompt) {
      // A second message can steer a running turn. Only a matching host
      // turn ID proves this. Repeated text or timing cannot establish it.
      if (turn && turn === state.turn && state.prompt && !state.stopped && !state.canceled &&
          event.text && !event.incomplete && state.events[0]?.kind === "prompt")
        event.continuation = true
      if (state.startSignals?.length) event.signals = state.startSignals
      delete state.startSignals
      if (!hook.annotated && !state.restartOnPrompt) prior = state.events.slice(-5).map(({replyTo, ...e}) => e)
      state.turn = turn
      state.prompt = id
    } else {
      state.turn ??= turn
      if (!state.prompt) event.incomplete = true
    }
    if (stop) {
      if (state.stopped && (!hook.followUp || state.continued)) return { skip: true } as const
      state.stopped = true
      state.continued = !!hook.followUp
    }
    state.seen = [...state.seen.slice(-127), id]
    state.checkingUntil = proposalDeadline
    const active = state.active
    const unchecked = state.uncheckedLearning ?? {from:state.events.length,host:hook.host}
    advance(state, event, !!previousOrigins)
    if (previousOrigins && state.events.at(-1)===event && state.events.length>unchecked.from) {
      state.learningOrigins = previousOrigins
      state.uncheckedLearning = unchecked
    }
    if (event.kind === "result" && !event.incomplete && event.call && hook.assignment)
      (state.agentAssignments ??= {})[event.call] = hook.assignment
    const retired = historyReset ? endCases(session,abandoned,id,event.kind) :
      active !== state.active ? endCases(session,active,id,event.kind) : undefined
    if (!stop) state.lastCommand = hook.commandHash
    if (hook.host === "codex" && turn && hook.id?.startsWith("result:") &&
        event.kind === "result" && !event.incomplete && event.call && event.success === undefined &&
        (event.tool === "Bash" || event.tool === "apply_patch")) {
      state.unconfirmed ??= {}
      state.unconfirmed[event.call] = hash(hook.id.slice("result:".length))
    }
    save()
    return { skip: false, live:true, session, revision, id, state, prior, previous, previousInvitation, retired, historyReset } as const
  })
}

// Consume only guidance that survived the latest completed assessment. Check
// prompt, graph and turn again inside the same transaction as deduplication.
export function resume(hook: Hook, rules: Rule[], onChannel?: () => void) {
  if (!hook.resume || hook.host !== "antigravity" || !hook.lastInput || !rules.length) return
  const session = hash(hook.host + ":" + hook.session)
  const versions = validate(rules)
  return withCache("write", db => {
    const row = db.query<Row, [string]>("SELECT revision,state FROM live WHERE id=?").get(session)
    if (!row) return
    const state: State = JSON.parse(row.state)
    if (!state.prompt || state.canceled || state.stopped || evidenceGaps(state.events).broken ||
        historyBoundary(hook,state.history).stale ||
        (hook.turn && state.turn !== hash(hook.turn)) ||
        state.events.findLast(e => e.kind === "prompt")?.text !== hook.lastInput) return
    // Record that the host offered a valid delivery channel even when the
    // original rules had nothing pending. An edited rule may need this slot.
    onChannel?.()
    if (state.pendingGraph !== hash(JSON.stringify([...versions]))) return
    const result = consumePending(state, rules, versions, session, hash(session + ":resume:" + row.revision))
    if (result.guidance.length) db.run("UPDATE live SET state=? WHERE id=?", [JSON.stringify(state), session])
    return { ...result, session, state }
  })
}

// Both the host and the dashboard consume pending instructions on their own
// state. Only the host may persist the result or credit a delivery.
export function consumePending(state: State, rules: Rule[], versions: Map<string, string>, session: string, event: string) {
  const guidance: string[] = []
  const observations: Observation[] = []
  const waiting = new Map<string, Opportunity>()
  for (const rule of rules) {
    const group = state.active.filter(o => o.id === rule.id && o.version === versions.get(rule.id))
    const op = group.find(o => o.pending)
    if (op && !group.some(o => o.disclosed)) waiting.set(rule.id, op)
  }
  const selected = selectGuidance(rules, new Set(waiting.keys()), id => {
    const pending = waiting.get(id)?.pending
    return typeof pending === "number" ? pending : 0
  })
  for (const rule of rules) {
    if (!selected.has(rule.id)) continue
    const op = waiting.get(rule.id)!
    delete op.pending
    op.disclosed = true
    guidance.push(rule.body)
    observations.push({ rule: op.id, version: op.version, session, opportunity: op.key, event,
      stage: state.events.at(-1)!.kind, verdict: "inconclusive", disclosed: true, intervened: false, resolves: false })
  }
  return { guidance, observations }
}

// A parallel proposal can arrive before the first decision returns. Merge
// denials by call ID, without replacing the newer evidence or reviving a
// superseded task. Ordinary stale guidance and verdicts are discarded.
export function commit({ session, revision, state }: Delivery, observations: Observation[] = []) {
  return withCache("write", db => {
    const row = db.query<Row, [string]>("SELECT revision,state FROM live WHERE id=?").get(session)
    if (!row) return false
    const current: State = JSON.parse(row.state)
    if (current.canceled || state.history?.generation !== current.history?.generation ||
        state.prompt !== current.prompt || current.turn !== state.turn) return false
    function merge(op: Opportunity, into: State, incoming: boolean) {
      const same = into.active.filter(o => o.id === op.id && o.version === op.version)
      const prior = same.find(o => o.key === op.key && o.target === op.target) ??
        same.find(o => !o.settled && o.target === op.target && o.intervention?.stage !== "stop") ??
        same.find(o => !o.settled && !o.target && !o.intervention)
      if (prior) {
        if (prior.settled) return
        // Two requests can independently create the first opportunity for
        // the same target. Keep the first committed key in either order.
        const fresh = incoming ? op : prior
        const committed = incoming ? prior : op
        const observation = observations.find(o => o.opportunity === fresh.key)
        if (observation) observation.opportunity = committed.key
        prior.key = committed.key
        prior.target ??= op.target
        prior.intervention = committed.intervention ?? fresh.intervention
        return
      }
      if (!incoming && !same.length) return
      const collision = same.find(o => o.key === op.key)
      if (collision) {
        // Two in-flight proposals can both try to claim the initial
        // disclosure. Only the first committed subject owns its row.
        const fresh = incoming ? op : collision
        const observation = observations.find(o => o.opportunity === fresh.key)
        fresh.key = hash(fresh.key + ":" + fresh.target)
        if (observation) observation.opportunity = fresh.key
      }
      into.active.push(op)
    }
    let update = state
    if (revision !== row.revision) {
      const last = state.events.at(-1)
      if (current.stopped || !last?.denied) return false
      const request = current.events.find(e => e.kind === "request" && e.call === last.call)
      if (!request) return false
      request.denied = true
      delete current.matches
      delete current.pendingGraph
      for (const op of state.active.filter(o => o.intervention?.index === state.events.length - 1)) {
        merge(op, current, true)
      }
      update = current
    } else {
      delete state.checkingUntil
      // Preserve denials merged by another process while we were asking.
      for (const [index, event] of current.events.entries()) {
        const request = state.events[index]
        if (!event.denied || request?.kind !== "request" || request.call !== event.call || request.denied) continue
        request.denied = true
        delete state.matches
        delete state.pendingGraph
        for (const op of current.active) {
          if (!op.settled && op.intervention?.stage === "request" && op.intervention.index === index)
            merge(op, state, false)
        }
      }
    }
    db.run("UPDATE live SET state=? WHERE id=?", [JSON.stringify(update), session])
    return true
  })
}
