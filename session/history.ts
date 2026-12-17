// Manual, scoped import only. Neither installation nor any hook imports this
// module. No directory scans, shell, selector execution or transcript storage.
import { lstat, realpath } from "node:fs/promises"
import { isAbsolute } from "node:path"
import { Schema } from "effect"
import { exclusive, proposal, proposalFile, replace, serializeProposal } from "./learning-store.ts"
import { leadToken, recognize, subjects, type Lead } from "./learning.ts"
import { withModel } from "./model.ts"
import { safeText } from "./privacy.ts"
import { hash, loadRules } from "./rules.ts"
import type { Host } from "./types.ts"

const Consent = Schema.Struct({
  consent: Schema.Literal(true),
  repository: Schema.NonEmptyString,
  from: Schema.NonEmptyString,
  until: Schema.NonEmptyString,
  files: Schema.NonEmptyArray(Schema.NonEmptyString)
})

type Prompt = { at: number; session: string; incident: string; text: string }
type Counts = { unavailable: number; excluded: number; duplicates: number; assessed: number }
function instant(value: unknown) {
  return typeof value === "string" && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN
}

// Establish provenance before returning any messages from a file. A single
// cross-repository or ambiguous record invalidates the entire export.
async function extract(path: string, repo: string, from: number, until: number, counts: Counts) {
  if (!isAbsolute(path) || await realpath(path) !== path) throw new Error()
  const stat = await lstat(path)
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024) throw new Error()
  const messages: Prompt[] = []
  let session: string | undefined
  let codex = false
  function identify(host: Host, id: unknown, cwd: unknown) {
    if (cwd !== repo || typeof id !== "string" || !id.trim()) throw new Error()
    const key = hash(host + ":" + id)
    if (session && key !== session) throw new Error()
    session = key
  }
  for (const line of (await Bun.file(path).text()).split("\n")) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    let text: unknown
    if (row.type === "session_meta") {
      identify("codex", row.payload.id, row.payload.cwd)
      if (row.payload.source?.subagent || row.payload.forked_from_id) throw new Error()
      codex = true
      continue
    } else if (codex && row.type === "turn_context" && row.payload.cwd && row.payload.cwd !== repo) {
      throw new Error()
    } else if (row.type === "event_msg" && row.payload?.type === "user_message") {
      if (!codex) throw new Error()
      text = row.payload.message
    } else if (row.type === "user" && row.message?.role === "user") {
      if (row.isMeta || row.isSidechain || row.agentId || row.isCompactSummary) continue
      identify("claude", row.sessionId, row.cwd)
      const content = row.message.content
      text = Array.isArray(content) && content.every(block => block.type === "text")
        ? content.map(block => block.text).join("\n") : content
    } else if (row.hookEventName === "PreInvocation" && row.invocationNum === 0) {
      if (row.rootConversationId && row.rootConversationId !== row.conversationId) continue
      identify("antigravity", row.conversationId, row.workspaceRoot)
      text = row.lastUserInput
    } else continue
    const at = instant(row.timestamp)
    if (!Number.isFinite(at) || at < from || at >= until || typeof text !== "string" ||
        !text.trim() || text.length > 1000 || !safeText(text) || /^\s*</.test(text)) {
      counts.excluded++
      continue
    }
    // Preserve the original timestamp across exports and resumes. A copy with
    // a new session ID must not count as independent support.
    const incident = hash(at + ":" + text.trim().replace(/\s+/g, " "))
    messages.push({ at, incident, session: session!, text })
  }
  if (!session) throw new Error()
  return messages
}

async function recover(input: unknown, signal: AbortSignal) {
  const request = Schema.decodeUnknownSync(Consent)(input, { onExcessProperty: "error" })
  const from = instant(request.from), until = instant(request.until)
  if (request.repository !== await realpath(".") || !(from < until) || request.files.length > 32)
    throw new Error("Invalid import scope")
  const counts: Counts = { unavailable: 0, excluded: 0, duplicates: 0, assessed: 0 }
  const unique = new Map<string, Prompt>()
  for (const path of request.files) {
    signal.throwIfAborted()
    const messages = await extract(path, request.repository, from, until, counts)
      .catch(() => { counts.unavailable++; return [] })
    for (const message of messages) {
      if (unique.has(message.incident)) counts.duplicates++
      else unique.set(message.incident, message)
    }
    if (unique.size > 1000) throw new Error("Narrow the time range")
  }
  if (!unique.size) return { counts, leads: [] }
  const choices = await subjects(await loadRules())
  const existing = new Set(choices.map(c => c.id))
  const conflicts = new Set<string>()
  const reviews = new Set<string>()
  const groups = new Map<string, Lead[]>()
  await withModel(async ask => {
    for (const prompt of [...unique.values()].sort((a, b) => a.at - b.at)) {
      signal.throwIfAborted()
      const found = await recognize([{kind: "prompt", text: prompt.text}], choices, async (state, questions) => {
        signal.throwIfAborted()
        const answers = await ask(state, questions)
        signal.throwIfAborted()
        if (answers.some(a => a === undefined)) throw new Error("Incomplete historical evidence")
        return answers
      })
      counts.assessed++
      if (!found) continue
      if (found.action === "revise" || found.action === "repeat") {
        reviews.add(found.id!)
        continue
      }
      const group = found.id ?? "history-" + prompt.incident
      if (found.action === "conflict") {
        conflicts.add(group)
        continue
      }
      if (!found.id) choices.push({ id: group, principle: prompt.text })
      const sources = groups.get(group) ?? []
      if (sources.some(s => s.session === prompt.session)) { counts.duplicates++; continue }
      const prior = existing.has(group) ? await proposal(group) : undefined
      if (prior?.evidence.some(e => e.incident === prompt.incident || e.session === prompt.session)) {
        counts.duplicates++
        continue
      }
      sources.push({ ...found, id: prior ? group : undefined, origin: "history", action: "candidate",
        session: prompt.session, incident: prompt.incident })
      groups.set(group, sources)
    }
  }, 120_000)
  signal.throwIfAborted()
  for (const id of conflicts) {
    groups.delete(id)
    if (existing.has(id)) await exclusive(async () => {
      const p = await proposal(id)
      signal.throwIfAborted()
      if (p?.status === "pending") await replace(proposalFile(id), serializeProposal({ ...p, status: "conflicted" }))
    })
  }
  signal.throwIfAborted()
  const leads = [...groups].flatMap(([group, sources]) => sources.map(lead => {
    const source = leadToken(lead)
    if (!source) throw new Error("Private cache unavailable")
    return { group, existing: lead.id, session: lead.session, source, untrustedExcerpt: lead.text }
  }))
  return { counts, leads, conflicts: [...conflicts], review: [...reviews] }
}

const controller = new AbortController()
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
  process.once(signal, () => controller.abort())
try {
  console.log(JSON.stringify(await recover(await Bun.stdin.json(), controller.signal)))
} catch {
  console.error(controller.signal.aborted ? "History import canceled." :
    "History unavailable. Check explicit consent, exact repository and date range, export size, private cache and model.")
  process.exitCode = 1
}
