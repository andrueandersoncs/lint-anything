export type Host = "codex" | "claude" | "antigravity"
export type Kind = "prompt" | "request" | "result" | "stop"
// Only the human fields contribute to text. A selection is a quotation
// attached to the prompt, never a separate event in the session.
export type Annotation = { comment?: string; assistantSelection: string }
// Private learning metadata. Preserve field boundaries even when a comment
// contains line breaks, has no usable selection or repeats another comment.
export type Passage = { kind: "request" | "comment"; number?: number; text: string; annotations?: Annotation[] }
export interface Event {
  kind: Kind
  // A further human instruction delivered inside the same running host turn.
  // An absent flag starts a turn, as in recordings without a host turn ID.
  continuation?: true
  // Call IDs confirmed complete as of this event, never at dispatch time.
  agentCompletions?: readonly string[]
  // Normalized facts from the hook or a completed helper. Never tool output.
  signals?: readonly string[]
  text?: string  // user request, visible final response, or bounded operation description
  annotations?: readonly Annotation[]
  replyTo?: string | null // null for a bundle of separate answers. Strings occur in archived traces only.
  tool?: string
  call?: string  // opaque correlation ID
  success?: boolean
  incomplete?: boolean
  denied?: boolean
}

export function turnStart(events: readonly Event[]) {
  return Math.max(0, events.findLastIndex(e => e.kind === "prompt" && !e.continuation))
}

export type AgentStep = { id: string; step: number } // hashed child identity and parent step

export interface Hook {
  host: Host
  session: string
  id?: string  // stable delivery ID, when available
  turn?: string
  rollout?: string  // Codex history version, independent of path and thread ID
  rewind?: boolean  // explicit rewind interrupt
  promptStamp?: string  // fingerprint of Antigravity's USER_INPUT creation time
  assignment?: AgentStep
  finishedAgents?: AgentStep[]
  event?: Event  // absent at startup or cancellation
  annotated?: boolean  // selection target has no verified prior exchange
  passages?: Passage[]
  start?: boolean
  resume?: boolean  // next context channel within the same Antigravity turn
  canceled?: boolean
  followUp?: boolean
  commandHash?: string  // identify a missing result without retaining raw command text
  transcript?: string
  lastInput?: string  // validate the current turn in Antigravity's live transcript
}

export interface Reply {
  guidance?: string
  block?: string
  warning?: string
}

// A guard can restrict judgment to a sequence of observable events. It
// carries no executable operation or permission. Each node has one operator.
export type Guard<Predicate = { match: string }> =
  | { all: Guard<Predicate>[] } | { any: Guard<Predicate>[] } | { after: Guard<Predicate> }
  | { event: Kind } | { tool: string } | { operation: string } | { success: boolean } | Predicate
  | { signal: string }

// Branch entry can only test recorded facts. Semantic questions live in match.
export type EntryCondition = Guard<never>

export interface Rule {
  // Derived from graph order. Never serialized into authored Markdown or sent to a model.
  position?: {publication:number; index:number}
  id: string
  // Selector leaves carry a binding name. Shell commands stay outside the
  // graph, including when a captured graph is replayed.
  project?: string
  match: string
  parents?: string[]
  conflicts?: string[]
  // Match only on these event kinds. Carry the decision through this turn.
  evidence?: Kind[]
  // A local case consumes one event on an established path.
  context?: { on: Kind | "question"; keep?: boolean; later?: boolean; close?: string; compare?: boolean }
  // Contextual cases check the current event, optionally comparing it
  // with the event bound to this instruction. Scope controls eligibility.
  checkEvidence?: Kind[]
  // Only include proposals and results for these exact host tool names.
  checkTools?: string[]
  // An observable condition for entering this branch, including routers.
  when?: EntryCondition
  enforce?: Guard
  body: string
  criteria?: { true: string; false: string }  // omitted on routing nodes
}

export type Verdict = "pass" | "violation" | "inconclusive" | "inapplicable"
export interface Decision {
  id: string
  project?: string
  applicable: boolean | undefined
  verdict: Verdict
  // A confirmed result or final response resolves the earlier, intervened breach.
  resolves?: boolean
}
