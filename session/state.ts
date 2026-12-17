import { withCache } from "../timeline/private-cache.ts"
import { incomplete } from "./engine.ts"
import { safeText } from "./privacy.ts"
import { hash } from "./rules.ts"
import type { Event, Hook } from "./types.ts"

interface Opportunity {
  id: string
  version: string
  key: string
  disclosed?: boolean
  intervention?: { index: number; target?: string; model: string; stage: "request" | "stop" }
}

export interface State {
  turn?: string
  prompt?: string
  events: Event[]
  seen: string[]
  active: Opportunity[]
  canceled?: boolean
  stopped?: boolean
  continued?: boolean
}

export interface Delivery {
  session: string
  revision: number
  id: string
  state: State
  prior: Event[]
}

export function clean(event: Event): Event {
  const { text, tool, call } = event
  if ((text && (!safeText(text) || text.length > 2000)) || (tool && !safeText(tool))) {
    return { kind: event.kind, incomplete: true }
  }
  return { ...event, call: call && hash(call) }
}

// Live and replayed prompts advance the same ordered session. A new turn
// resets Stop's allowance, not a still-relevant instruction or prior edit.
// Drop unusable history at the next prompt so gaps cannot disable all turns.
export function advance(state: State, event: Event) {
  if (event.kind === "prompt") {
    if (!event.text || state.canceled || incomplete(state.events)) {
      state.events = []
      state.active = []
    }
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
    }
  }
  if (event.kind === "request" && (!event.call || settled(event.call))) event.incomplete = true
  if (event.kind === "stop" && events.some(e => e.kind === "request" && !e.denied && !settled(e.call))) {
    event.incomplete = true
  }
  events.push(event)
  // Never pretend a truncated sequence is complete. The next prompt can restart.
  while (events.length > 48 || JSON.stringify(events).length > 12000) {
    events.splice(1, 1)
    events[0]!.incomplete = true
  }
}

const fresh = (): State => ({ events: [], seen: [], active: [] })
type Row = { revision: number; state: string }

// Reserve the delivery before asking a model. A concurrent prompt, cancellation
// or later event invalidates any answer still in flight. No lock during I/O.
export function receive(hook: Hook) {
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
    if (hook.canceled) {
      if (!turn || !state.turn || turn === state.turn) {
        state = { ...fresh(), seen: state.seen, canceled: true, turn }
        save()
      }
      return { skip: true } as const
    }
    const event = clean(hook.event!)
    const prompt = event.kind === "prompt"
    const stop = event.kind === "stop"
    // Stop can be installed alone. Never mistake a generated local ID for a
    // host turn ID or disable artifact checks when there was no prompt hook.
    const different = turn && state.turn && turn !== state.turn
    // A late result is still stale after Stop. Only restart the fallback
    // when no prompt hook owns the current turn.
    if (!prompt && !hook.followUp && !state.prompt && !state.canceled &&
        (different || stop && !turn && !hook.id)) {
      state = { ...fresh(), seen: state.seen }
    }
    const fallback = prompt ? [turn ? "" : revision, event.text] :
      stop ? [state.prompt ?? turn ?? revision, !!hook.followUp] : event.call ?? revision
    const id = hash(JSON.stringify([session, turn, event.kind, hook.id ?? fallback]))
    const duplicate = state.seen.includes(id) || (prompt && !hook.id && !turn &&
      state.events.at(-1)?.kind === "prompt" && state.events.at(-1)?.text === event.text)
    if (duplicate || (!prompt && (state.canceled || (turn && state.turn && turn !== state.turn)))) {
      const denied = event.kind === "request" && state.events.some(e => e.call === event.call && e.denied)
      return { skip: true, denied } as const
    }
    let prior: Event[] = []
    if (prompt) {
      prior = state.events.slice(-5)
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
    advance(state, event)
    save()
    return { skip: false, session, revision, id, state, prior } as const
  })
}

// A parallel proposal can arrive before the first decision returns. Merge
// denials by call ID, without replacing the newer evidence or reviving a
// superseded task. Ordinary stale guidance and verdicts are discarded.
export function commit({ session, revision, state }: Delivery) {
  return withCache("write", db => {
    const row = db.query<Row, [string]>("SELECT revision,state FROM live WHERE id=?").get(session)
    if (!row) return false
    const current: State = JSON.parse(row.state)
    if (current.canceled || state.prompt !== current.prompt || current.turn !== state.turn) return false
    let update = state
    if (revision !== row.revision) {
      const last = state.events.at(-1)
      if (current.stopped || !last?.denied) return false
      const request = current.events.find(e => e.kind === "request" && e.call === last.call)
      if (!request) return false
      request.denied = true
      for (const op of state.active.filter(o => o.intervention?.index === state.events.length - 1)) {
        const previous = current.active.find(o => o.id === op.id)
        if (!previous) current.active.push(op)
        else if (previous.version === op.version) previous.intervention ??= op.intervention
      }
      update = current
    } else {
      // Preserve denials merged by another process while we were asking.
      for (const e of current.events.filter(e => e.denied)) {
        const request = state.events.find(r => r.kind === "request" && r.call === e.call)
        if (request) request.denied = true
      }
      for (const op of state.active) {
        op.intervention ??= current.active.find(o => o.key === op.key)?.intervention
      }
    }
    db.run("UPDATE live SET state=? WHERE id=?", [JSON.stringify(update), session])
    return true
  })
}
