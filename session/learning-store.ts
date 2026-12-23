// Shared records contain the submitted examples and opaque support IDs.
// The original human message lives only in a short-lived encrypted local lead.
import { lstatSync, mkdirSync, renameSync, rmSync } from "node:fs"
import type { Database } from "bun:sqlite"
import { Schema } from "effect"
import { coversOutcomes } from "../src/example-coverage.ts"
import { withCache } from "../timeline/private-cache.ts"
import { safeText } from "./privacy.ts"
import { hash } from "./rules.ts"
import { assignsWork, claudeAgent, dispatchSignal, foregroundComplete, toolName } from "./operations.ts"
import type { Event } from "./types.ts"

export const Id = Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9_-]{0,79}$/))
export const Session = Schema.String.check(Schema.isPattern(/^[0-9a-f]{16}$/))
// Live and exported evidence share the same host-scoped session key. Some
// older hosts expose no stable message ID. Their proven source is the session.
export function sourceIncident(session: string, turn?: string, event?: string) {
  if (turn) return hash(JSON.stringify([session, "turn", turn]))
  if (event) return hash(JSON.stringify([session, "event", event]))
  return session
}

export const Summary = Schema.NonEmptyString.check(Schema.isMaxLength(500), Schema.isPattern(/^[^\r\n]+$/))
const EventData = Schema.Struct({
  kind: Schema.Literals(["prompt", "request", "result", "stop"]),
  continuation: Schema.optional(Schema.Literal(true)),
  agentCompletions: Schema.optional(Schema.Array(Id)),
  signals: Schema.optional(Schema.Array(Id).check(Schema.isMaxLength(4))),
  text: Schema.optional(Summary),
  replyTo: Schema.optional(Schema.NullOr(Summary)),
  tool: Schema.optional(Summary),
  call: Schema.optional(Id),
  success: Schema.optional(Schema.Boolean),
  denied: Schema.optional(Schema.Boolean),
  incomplete: Schema.optional(Schema.Boolean)
})
const Trace = Schema.Struct({
  events: Schema.NonEmptyArray(EventData),
  expect: Schema.NonEmptyArray(Schema.Literals(["inapplicable", "inconclusive", "pass", "violation"])),
  peers: Schema.optional(Schema.Record(Id,Schema.Boolean)),
  boundary: Schema.optional(Schema.Literals(["exception", "near-miss"]))
})
export type Trace = typeof Trace.Type
export const Suite = Schema.Array(Trace)
// Schema order is part of the model input. Recording, replay and activation
// must agree even if authors serialize prompt fields in a different order.
export const decodeSuite = (input: unknown) =>
  Schema.decodeUnknownSync(Suite)(input, { onExcessProperty: "error" })
const Support = Schema.Struct({
  origin: Schema.Literals(["live", "history"]),
  session: Session,
  incident: Session,
  scope: Summary,
  recovery: Schema.optional(Schema.Boolean),
  examples: Suite
})
const Objection = Schema.Struct({
  origin: Support.fields.origin, session: Session, incident: Session,
  kind: Schema.Literals(["conflict", "exception"]),
  scope: Schema.optional(Summary)
})
const Proposal = Schema.Struct({
  status: Schema.Literals(["pending", "conflicted", "dismissed", "promoted", "expired"]),
  principle: Summary,
  procedural: Schema.optional(Schema.Boolean),
  direct: Schema.Boolean,
  expires: Schema.String.check(Schema.isPattern(/^\d{4}-\d\d-\d\d$/)),
  evidence: Schema.Array(Support),
  objections: Schema.optional(Schema.Array(Objection))
})
export type Proposal = typeof Proposal.Type
// Contrary observations have separate source references and never count
// toward promotion. Store only opaque IDs and the agent’s proposed wording.
export function withObjections(p: Proposal, extra: readonly (typeof Objection.Type)[]): Proposal {
  const observations = new Map([...p.objections ?? [], ...extra].map(o => [o.incident, o]))
  const objections = [...observations.values()]
  return { ...p, objections, status: objections.some(o => o.kind === "conflict") ? "conflicted" : p.status }
}
export const today = () => new Date().toISOString().slice(0, 10)
export const ready = (p: Proposal) => p.status === "pending" && p.expires > today() &&
  new Set(p.evidence.map(e => e.incident)).size === p.evidence.length &&
  ((p.direct && p.evidence.some(e => e.origin === "live")) || new Set(p.evidence.map(e => e.session)).size >= 2)
export const proposalFile = (id: string) => `.lint-anything/candidates/session/${id}.md`
export const examplesFile = (id: string) => `.lint-anything/examples/session/${id}.json`
export const ruleFile = (id: string) => `.lint-anything/session/${id}.md`

export function safe(value: unknown) {
  if (typeof value === "string" && !safeText(value)) throw new Error("Remove quoted material, role markers or control characters")
  if (value && typeof value === "object") Object.values(value).forEach(safe)
}

// All paths are built from internal directory names and validated IDs.
function checkPath(file: string, root = "") {
  let path = root
  for (const part of file.split("/")) {
    if (!part || part === ".." || part.includes("\\")) throw new Error("Invalid path")
    path = path ? path + "/" + part : part
    if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error("Unexpected symlink")
  }
  return lstatSync(path, { throwIfNoEntry: false })
}

export async function read(path: string, root = "") {
  const stat = checkPath(path, root)
  if (!stat) return
  if (!stat.isFile() || stat.size > 4 * 1024 * 1024) throw new Error("Expected a small regular file")
  return Bun.file(root ? root + "/" + path : path).text()
}

export async function exclusive(run: () => Promise<void>) {
  const lock = ".lint-anything/cache/session-review.lock"
  checkPath(lock)
  mkdirSync(".lint-anything/cache", { recursive: true })
  mkdirSync(lock)
  try { await run() } finally { rmSync(lock, { recursive: true }) }
}

export async function replace(path: string, text?: string) {
  checkPath(path)
  if (text === undefined) return rmSync(path, { force: true })
  const temp = path + "." + crypto.randomUUID()
  await Bun.write(temp, text)
  renameSync(temp, path)
}

export async function proposal(id: string) {
  const source = await read(proposalFile(id))
  if (!source) return
  const front = /^---\r?\n(.*?)\r?\n---(?:\r?\n|$)/s.exec(source)
  if (!front) throw new Error("Invalid session proposal")
  const p = Schema.decodeUnknownSync(Proposal)(Bun.YAML.parse(front[1]!), { onExcessProperty: "error" })
  safe(p)
  return p
}

export function serializeProposal(p: Proposal) {
  return `---\n${Bun.YAML.stringify(p, null, 2).trim()}\n---\n# ${p.principle}\n`
}

export type ProposalChange = { id: string; old?: Proposal; next?: Proposal }

// Called under exclusive(). Validate the source and publish staged changes
// in the same private-cache transaction. A canceled prompt, failed claim
// or failed rename must leave every affected practice as it was.
export async function publish<T>(changes: ProposalChange[], consume: (db: Database) => T) {
  const files: { path: string; staged: string; original?: string }[] = []
  const written: typeof files = []
  try {
    for (const { id, old, next } of changes) {
      const path = proposalFile(id)
      if (!Bun.deepEquals(old, await proposal(id))) throw new Error("Proposal changed during validation")
      if (!next) continue
      const staged = path + "." + crypto.randomUUID()
      files.push({ path, staged, original: await read(path) })
      await replace(staged, serializeProposal(next))
    }
    const saved = withCache("write", db => {
      const result = consume(db)
      for (const file of files) {
        renameSync(file.staged, file.path)
        written.push(file)
      }
      return { result }
    })
    if (saved) return saved.result
    for (const file of written.reverse()) await replace(file.path, file.original)
    throw new Error("Source expired or recording failed. Check the proposal before retrying.")
  } finally {
    for (const file of files) await replace(file.staged)
  }
}

export async function proposals() {
  const result = new Map<string, Proposal>()
  const dir = ".lint-anything/candidates/session"
  if (!checkPath(dir)?.isDirectory()) return result
  for await (const f of new Bun.Glob("*.md").scan(dir)) {
    const id = f.slice(0, -3)
    if (!Schema.is(Id)(id)) continue
    const p = await proposal(id)
    if (p && p.status !== "promoted") result.set(id, p)
  }
  return result
}

// Call labels identify associations. Preserve case and spacing in examples
// and reports (paths and source can depend on them). Only the holdout gate
// treats cosmetic edits as insufficient evidence of a fresh example.
export function fingerprint(trace: { events: readonly Event[] }, purpose: "example" | "freshness" = "example") {
  const calls = new Map<string, number>()
  return hash(JSON.stringify(trace.events.map(({kind, text, tool, call, success, incomplete, denied, signals, replyTo,
    continuation, agentCompletions}) => {
    if (call && !calls.has(call)) calls.set(call, calls.size)
    const content = purpose === "freshness" ? text?.toLowerCase().replace(/\s+/g, " ").trim() : text
    return [kind, content, tool, call && calls.get(call), success, !!incomplete, !!denied,
      ...continuation ? [{continuation}] : [],
      ...agentCompletions ? [{agentCompletions:agentCompletions.map(id => calls.get(id)).sort()}] : [],
      ...replyTo !== undefined ? [{replyTo:purpose==="freshness" ? replyTo?.toLowerCase().replace(/\s+/g," ").trim() ?? null : replyTo}] : [],
      ...purpose === "example" && signals?.length ? [signals.toSorted()] : []]
  })))
}

const promptSignals = [
  "practice-invited","practice-revise","practice-record","practice-conflict","session-maintenance",
  "artifact-draft","artifact-approval","artifact-candidate","artifact-conflict","artifact-miss",
  "artifact-exception","artifact-false-positive","artifact-maintenance"
]
const helperSignals = new Map([
  ["lint-anything history", ["history-seeds","practice-leads","practice-conflict"]],
  ["lint-anything review-session", ["practice-ready","practice-leads","practice-conflict"]]
])

export function verifyEvents(events: Trace["events"]) {
  safe(events)
  if (events[0].kind !== "prompt" || events.length > 24)
    throw new Error("Start with a prompt and include at most 24 events")
  const open = new Map<string, string>()
  const commands = new Map<string, string | undefined>()
  const seen = new Set<string>()
  const assigned = new Map<string,boolean>()
  let running = false
  for (const e of events) {
    if (e.continuation !== undefined && (e.continuation !== true || e.kind !== "prompt" || !running))
      throw Error("A continuation must be a prompt inside an unfinished turn")
    if (e.kind === "prompt") {
      if (!e.continuation) for (const [call,background] of assigned) if (!background) assigned.delete(call)
      running = true
    }
    if (e.kind === "stop") running = false
    if (e.agentCompletions && (e.kind !== "stop" || !e.signals?.includes("agent-completed") ||
        !e.agentCompletions.length || !e.agentCompletions.every(call => assigned.delete(call))))
      throw Error("Link each agent completion to a distinct outstanding assignment")
    if (e.replyTo !== undefined && (e.kind !== "prompt" || !e.text)) throw Error("A linked answer requires a human prompt")
    if (e.tool !== undefined && !toolName(e.tool)) throw Error("Use the exact host tool name")
    const dispatch = e.kind === "result" && (!claudeAgent(e.tool) || !!e.signals) && dispatchSignal(e.tool)
    if (dispatch && e.success === true) throw Error("Dispatch does not establish a successful review")
    if (e.signals) {
      const allowed = e.kind === "prompt" ? promptSignals :
        e.kind === "stop" && e.agentCompletions ? ["agent-completed"] :
        foregroundComplete(e) ? ["agent-completed"] :
        dispatch && e.success === undefined ? [dispatch] :
        e.kind === "result" && e.success && e.call && commands.get(e.call) === e.text
          ? [...helperSignals.get(e.text ?? "") ?? [], "practice-recovery"] : undefined
      if (!allowed || !e.signals.length || e.incomplete || new Set(e.signals).size !== e.signals.length ||
          !e.signals.every(signal => allowed.includes(signal)))
        throw new Error("Use distinct prompt observations or signals from a linked dispatch or successful helper")
    }
    if ((e.kind === "prompt" || e.kind === "stop") && (e.call !== undefined || e.tool !== undefined) ||
        e.kind !== "result" && e.success !== undefined || e.kind !== "request" && e.denied !== undefined)
      throw new Error("Only tool requests and results have call IDs. Denials belong to requests and outcomes to results.")
    if (e.kind === "request") {
      if (!e.call || !e.tool || seen.has(e.call)) throw new Error("Give each request its own call ID and tool")
      seen.add(e.call)
      commands.set(e.call, e.text)
      if (!e.denied) open.set(e.call, e.tool)
    }
    if (e.kind === "result" && !e.incomplete &&
        (!e.call || !e.tool || e.tool !== open.get(e.call) || !open.delete(e.call)))
      throw new Error("Link results by tool and call ID to earlier requests or mark them incomplete")
    if (e.kind === "result" && !e.incomplete && assignsWork(e.tool) && e.call && e.success === undefined &&
        (!claudeAgent(e.tool) || e.signals?.includes("agent-started")))
      assigned.set(e.call,claudeAgent(e.tool))
    if (e.kind === "stop" && open.size && !e.incomplete)
      throw new Error("Mark Stop incomplete when a result is missing")
  }
}

export function verifyTraces(traces: readonly Trace[], requirePair = true) {
  for (const { events, expect } of traces) {
    verifyEvents(events)
    if (events.length !== expect.length) throw new Error("Start with a prompt and label each of at most 24 event prefixes")
  }
  if (requirePair && !coversOutcomes(traces.map(t => t.expect.at(-1))))
    throw new Error("Include a mistake and a passing alternative")
}
