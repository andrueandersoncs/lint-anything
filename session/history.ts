// Manual, scoped import only. Neither installation nor any hook imports this
// module. No directory scans, shell, selector execution or transcript storage.
import { lstat, realpath } from "node:fs/promises"
import { capture, trace, tracing } from "../timeline/trace.ts"
import { basename, dirname, isAbsolute, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { Schema } from "effect"
import { operation, status } from "./hosts.ts"
import { corroborate, discoveryPass, turnContexts } from "./corroborate.ts"
import { exclusive, proposal, proposalFile, replace, serializeProposal, withObjections } from "./learning-store.ts"
import { leadToken, recognize, subjects, type Lead } from "./learning.ts"
import { fits, withModel, type Ask } from "./model.ts"
import { codexAnnotations, codexEnvelope, codexFields, screened, turnLimitState } from "./privacy.ts"
import { check } from "./detector.ts"
import { hash, loadRules } from "./rules.ts"
import type { Event, Host, Passage } from "./types.ts"

const Consent = Schema.Struct({
  consent: Schema.Literal(true),
  discovery: Schema.optional(Schema.Boolean),
  contextConsent: Schema.optional(Schema.Boolean),
  selectionConsent: Schema.optional(Schema.Boolean),
  commandWorktrees: Schema.optional(Schema.Array(Schema.NonEmptyString).check(Schema.isMaxLength(64))),
  repository: Schema.NonEmptyString,
  from: Schema.NonEmptyString,
  until: Schema.NonEmptyString,
  files: Schema.NonEmptyArray(Schema.Union([Schema.NonEmptyString, Schema.Struct({
    file: Schema.NonEmptyString, repository: Schema.NonEmptyString
  })]))
})

export type Prompt = {
  at: number; session: string; incident: string; text: string; prior: Event[]
  annotations?: Event["annotations"]; passages?: Passage[]; turn?: string; partial?: boolean
}
type SplitTurn = { fields: Prompt[]; context: Event[] }
export type Counts = { unavailable: number; excluded: number; duplicates: number; assessed: number; withPrior: number; withActions: number }
function instant(value: unknown) {
  return typeof value === "string" && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(value) ? Date.parse(value) : NaN
}

// Current Codex exports can contain both a completed user turn and a
// response_item with role "user". The latter may carry injected context,
// instructions or a partial copy and is never a human evidence source.
function userItem(row: any) {
  return row.type === "event_msg" && row.payload?.type === "item_completed" &&
    row.payload.item?.type === "UserMessage"
}

function userText(item: any) {
  if (!Array.isArray(item.content) || item.content.length !== 1 || item.is_meta || item.injected) return
  const field = item.content[0]
  if (field?.type !== "text" || typeof field.text !== "string" ||
      (field.text_elements != null && (!Array.isArray(field.text_elements) || field.text_elements.length)) ||
      Object.keys(field).some(key => !["type","text","text_elements"].includes(key))) return
  return field.text
}

// Track only the preceding exchange within this file. Admit only named host
// fields and reduce operations before recognition. Never forward tool output.
// A gap, an ambiguous link or a sixth event drops context until a new prompt.
class Exchange {
  events: Event[] = []
  clear() { this.events = [] }
  append(event: Event) {
    if (!this.events.length) return
    if (this.events.length >= 5 || this.events.at(-1)?.kind === "stop") return this.clear()
    this.events.push(event)
  }
  reply(text: unknown) {
    if (!screened(text, 400)) return this.clear()
    const last = this.events.at(-1)
    if (last?.kind === "stop" && last.text === text) return
    if (this.events.some(e => e.kind === "request" && !this.events.some(r =>
        r.kind === "result" && r.call === e.call))) return this.clear()
    this.append({ kind: "stop", text })
  }
  request(call: unknown, tool: unknown, input: unknown) {
    if (typeof call !== "string" || !call.trim() || this.events.some(e => e.call === call) ||
        typeof tool !== "string" || !input || typeof input !== "object" || Array.isArray(input)) return this.clear()
    let text: string | undefined
    if (["Bash", "Shell", "exec_command", "run_command"].includes(tool)) text = operation(tool, input)
    if (["Edit", "Write", "MultiEdit", "apply_patch", "edit_file", "write_file"].includes(tool)) text = "edit file"
    if (["Read", "read_file"].includes(tool)) text = "read file"
    if (!text || text === "shell command") return this.clear()
    this.append({ kind: "request", tool, call, text })
  }
  result(call: unknown, success: unknown, tool?: string) {
    const request = this.events.find(e => e.kind === "request" && e.call === call)
    if (!request || typeof success !== "boolean" || (tool && request.tool !== tool) ||
        this.events.some(e => e.kind === "result" && e.call === call)) return this.clear()
    this.append({ ...request, kind: "result", success })
  }
}

// A command may run in another explicitly approved worktree. Verify both
// directions of a standard Git registration without running Git, following
// redirects or trusting a matching folder name or remote. A command location
// never changes the single origin explicitly approved for an export.
async function gitCommon(root: string) {
  if (!isAbsolute(root) || await realpath(root) !== root) throw new Error("Noncanonical checkout")
  const marker = join(root, ".git")
  if ((await lstat(marker)).isDirectory()) return marker
  async function pointer(path: string) {
    const stat = await lstat(path)
    if (!stat.isFile() || stat.size > 4096 || await realpath(path) !== path) throw new Error("Invalid Git pointer")
    const line = (await Bun.file(path).text()).replace(/\r?\n$/, "")
    if (!line || /[\0\r\n]/.test(line)) throw new Error("Invalid Git pointer")
    return line
  }
  const value = await pointer(marker)
  if (!value.startsWith("gitdir: ")) throw new Error("Invalid Git registration")
  const admin = resolve(root, value.slice(8))
  const common = dirname(dirname(admin))
  if (basename(common) !== ".git" || basename(dirname(admin)) !== "worktrees" ||
      await realpath(admin) !== admin ||
      resolve(admin, await pointer(join(admin, "commondir"))) !== common ||
      resolve(admin, await pointer(join(admin, "gitdir"))) !== marker)
    throw new Error("Invalid worktree registration")
  return common
}

async function verifyWorktrees(repo: string, roots: readonly string[]) {
  if (roots.length === 0) return
  const common = await gitCommon(repo)
  for (const root of roots)
    if (await gitCommon(root) !== common) throw new Error("Unrelated checkout")
}

// Establish provenance before returning any messages from a file. A single
// cross-repository or ambiguous record invalidates the entire export.
export async function extract(path: string, repo: string, from: number, until: number, counts: Counts, context: boolean,
  commandWorktrees: readonly string[] = [], selections = false, turns?: SplitTurn[]) {
  await verifyWorktrees(repo, commandWorktrees)
  const approved = new Set(commandWorktrees)
  if (!isAbsolute(path) || await realpath(path) !== path) throw new Error()
  const stat = await lstat(path)
  if (!stat.isFile() || stat.size > 64 * 1024 * 1024) throw new Error()
  const messages: Prompt[] = []
  const split: SplitTurn[] = []
  let excluded = 0
  let session: string | undefined
  let codex = false
  let currentTurn: string | undefined
  let priorTurn: string | undefined
  let previous = -Infinity
  const prior = new Exchange()
  function checkRoot(cwd: unknown, command = false) {
    if (typeof cwd !== "string") throw new Error()
    const path = cwd.startsWith("file:") ? fileURLToPath(cwd) : cwd
    if (path === repo || path === repo + "/") return true
    if (!command || !approved.has(path.replace(/\/$/, ""))) throw new Error()
    prior.clear()
    return false
  }
  function identify(host: Host, id: unknown, cwd: unknown) {
    checkRoot(cwd)
    if (typeof id !== "string" || !id.trim()) throw new Error()
    const key = hash(host + ":" + id)
    if (session && key !== session) throw new Error()
    session = key
  }
  const lines = (await Bun.file(path).text()).split("\n")
  // Choose a representation using only the approved interval. A later
  // client upgrade in a resumed export cannot change earlier evidence.
  const modern = lines.some(line => {
    if (!line.trim()) return false
    const row = JSON.parse(line)
    if (!userItem(row)) return false
    const at = instant(row.timestamp)
    return at >= from && at < until
  })
  for (const line of lines) {
    if (!line.trim()) continue
    const row = JSON.parse(line)
    if (!row || typeof row !== "object" || Array.isArray(row)) throw new Error()
    const at = instant(row.timestamp)
    const eligible = at >= from && at < until
    const completedUser = userItem(row)
    if (!codex && ["turn_context", "event_msg", "response_item"].includes(row.type)) throw new Error()
    const turn = row.payload?.turn_id
    if (codex && turn != null && (typeof turn !== "string" || !turn.trim())) throw new Error()
    // A new user turn can refer to the previous exchange. Tool evidence
    // and replies, however, must belong to the prompt they would extend.
    function sameTurn() {
      const declared = turn ?? currentTurn
      if (priorTurn && declared && priorTurn !== declared) prior.clear()
      priorTurn ??= declared
      return ordered()
    }
    function ordered() {
      if (!eligible || at < previous) prior.clear()
      previous = at
      return eligible && prior.events.length > 0
    }
    // Validate provenance even in human-only mode. A foreign result or
    // response makes the export ambiguous regardless of what may be sent.
    if (codex && row.type === "event_msg") {
      if (row.payload?.thread_id) identify("codex", row.payload.thread_id, repo)
      if (row.payload?.type === "item_completed") {
        const cwd = row.payload.item?.cwd
        if (cwd != null && !checkRoot(cwd, row.payload.item.type === "CommandExecution")) continue
      }
    }
    let text: unknown, fields: string[] | undefined
    let passages: Passage[] | undefined
    let splitComments = false
    if (row.type === "session_meta") {
      identify("codex", row.payload.id, row.payload.cwd)
      if (row.payload.source?.subagent || row.payload.source === "subagent" ||
          row.payload.forked_from_id || row.payload.parent_thread_id) throw new Error()
      codex = true
      currentTurn = priorTurn = undefined
      prior.clear()
      continue
    } else if (codex && row.type === "turn_context") {
      if (row.payload.cwd != null) checkRoot(row.payload.cwd)
      currentTurn = turn
      continue
    } else if (completedUser || row.type === "event_msg" && row.payload?.type === "user_message") {
      if (!codex || completedUser && !row.payload.thread_id) throw new Error()
      // A skipped legacy event may be a mirror or an unpaired user turn.
      // Do not attach earlier context across that uncertain boundary.
      if (modern && !completedUser) { prior.clear(); continue }
      priorTurn = currentTurn = turn ?? currentTurn
      text = completedUser ? userText(row.payload.item) : row.payload.message
      if (typeof text === "string" && /^\s*#{1,3}\s+(?:AGENTS\.md\b|Context from my IDE\b|Browser comments\b)/im.test(text)) text = undefined
      if (typeof text === "string" && text.includes("<response-annotations>")) {
        // An approved quote belongs only to this comment. Its original
        // answer may be many turns old. Never follow a source link.
        const decoded = codexAnnotations(text)
        // Remove unapproved quotes from *all* private representations at
        // intake. A later search or record cannot expand this consent.
        passages = decoded?.passages.map(({ kind, number, text, annotations }) =>
          ({ kind, number, text, ...(selections && annotations && { annotations }) }))
        splitComments = !!decoded?.multiple
        fields = decoded && (decoded.multiple ? decoded.fields : [decoded.text])
        text = decoded && (decoded.multiple || screened(decoded.text, 1000)) ? decoded.request : undefined
      } else if (typeof text === "string" && codexEnvelope.test(text)) {
        fields = codexFields(text)
        text = undefined
      }
    } else if (codex && row.type === "response_item") {
      const item = row.payload
      if (item.type !== "function_call" && item.type !== "custom_tool_call") continue
      const args = item.name === "apply_patch" && item.type === "custom_tool_call" ? {} : item.type === "function_call" &&
        (typeof item.arguments === "string" ? JSON.parse(item.arguments) : item.arguments)
      if (args?.workdir != null && !checkRoot(args.workdir, item.name === "exec_command")) continue
      if (!context || !sameTurn()) continue
      prior.request(item.call_id, item.name, args)
      continue
    } else if (codex && context && row.type === "event_msg") {
      const { type, item } = row.payload
      if (type === "turn_aborted") prior.clear()
      if (type === "agent_message" && row.payload.phase === "final_answer" && sameTurn())
        prior.reply(row.payload.message)
      if (type === "task_complete" && row.payload.last_agent_message && sameTurn())
        prior.reply(row.payload.last_agent_message)
      if (type === "item_completed" && ["CommandExecution", "FileChange"].includes(item?.type)) {
        if (!sameTurn()) continue
        const ok = item.status === "completed"
        if (!["completed", "failed"].includes(item.status) || item.type === "CommandExecution" &&
            (!Number.isInteger(item.exit_code) || ok !== (item.exit_code === 0))) prior.clear()
        else prior.result(item.id, ok, item.type === "FileChange" ? "apply_patch" : "exec_command")
      }
      continue
    } else if ((row.type === "user" || row.type === "assistant") && row.message?.role === row.type) {
      if (row.isMeta || row.isSidechain || row.agentId || row.isCompactSummary) { prior.clear(); continue }
      identify("claude", row.sessionId, row.cwd)
      const content = row.message.content
      if (row.type === "assistant") {
        if (!context || !ordered()) continue
        if (!Array.isArray(content)) { prior.clear(); continue }
        for (const block of content) if (block.type === "tool_use")
          prior.request(block.id, block.name, block.input)
        if (row.message.stop_reason === "end_turn")
          prior.reply(content.filter(b => b.type === "text").map(b => b.text).join("\n"))
        continue
      }
      if (Array.isArray(content) && content.every(b => b.type === "tool_result")) {
        if (context && ordered()) for (const b of content)
          prior.result(b.tool_use_id, typeof b.is_error === "boolean" ? !b.is_error : undefined)
        continue
      }
      text = Array.isArray(content) && content.every(block => block.type === "text")
        ? content.map(block => block.text).join("\n") : content
    } else if (["PreInvocation", "PreToolUse", "PostToolUse"].includes(row.hookEventName)) {
      if (row.rootConversationId && row.rootConversationId !== row.conversationId) { prior.clear(); continue }
      identify("antigravity", row.conversationId, row.workspaceRoot)
      if (row.workspacePaths && !row.workspacePaths.every((path: unknown) => path === repo)) throw new Error()
      if (row.hookEventName !== "PreInvocation") {
        if (!context || !ordered()) continue
        const { id, name, args } = row.toolCall ?? {}
        // A host can change arguments between proposal and execution.
        // Link only exact, identified operations, never the raw arguments.
        if (typeof id !== "string" || !id.trim()) { prior.clear(); continue }
        const call = hash(JSON.stringify([id, name, args]))
        if (row.hookEventName === "PreToolUse") prior.request(call, name, args)
        else prior.result(call, status("antigravity", row, name), name)
        continue
      }
      if (row.invocationNum !== 0) continue
      text = row.lastUserInput
    } else continue
    ordered()
    // An attached request, answer or comment has no verified link to the
    // preceding exchange. Only an annotation's explicit request can anchor
    // the following exchange.
    if (fields) prior.clear()
    // Retain eligible objections, but never earn support or provide later
    // context when an omitted sibling could have withdrawn permission.
    const partial = splitComments && fields?.some(field => !screened(field, 1000))
    const first = messages.length
    const normalize = (value: string) => value.trim().replace(/\s+/g, " ")
    const byText = new Map<string, Passage[]>()
    if (splitComments) for (const passage of passages!) {
      if (!screened(passage.text, 1000)) continue
      const key = normalize(passage.text)
      if (!byText.has(key)) byText.set(key, [])
      byText.get(key)!.push(passage)
    }
    for (const field of fields ?? [text]) {
      if (!eligible || !screened(field, 1000)) {
        excluded++
        continue
      }
      // Preserve the original timestamp across exports and resumes. A copy
      // with a new session ID cannot count as independent support.
      const normalized = normalize(field)
      const incident = hash(at + ":" + normalized)
      const local = splitComments ? byText.get(normalized) : passages
      const annotations = local?.flatMap(p => p.annotations ?? [])
      messages.push({ at, incident, session: session!, text: field, prior: prior.events,
        ...(partial && { partial }), ...(local && { passages: local }), ...(annotations?.length && { annotations }) })
    }
    prior.events = eligible && !partial && screened(text, 400) ? [{ kind: "prompt", text }] : []
    if (turns && messages.length - first > 1) {
      const fields = messages.slice(first)
      if (splitComments) {
        const turn = hash(JSON.stringify(fields.map(p => p.incident)))
        for (const field of fields) field.turn = turn
      }
      split.push({ fields, context: prior.events })
    }
  }
  if (!session) throw new Error()
  turns?.push(...split)
  counts.excluded += excluded
  return messages
}

// A turn-wide limit can appear in a different answer, comment or request.
// Only compare eligible human fields here. This check can remove evidence,
// never supply support, and runs before either path creates a source.
async function respectTurnLimits(turns: SplitTurn[], unique: Map<string, Prompt>, counts: Counts, signal: AbortSignal) {
  if (!turns.length) return
  const questions = [check("discovery","turn-limit")]
  const allowed = new Map<string, boolean>()
  await withModel(async ask => {
    for (const {fields, context} of turns) {
      signal.throwIfAborted()
      const state = turnLimitState(fields)
      if (!allowed.has(state)) {
        const [score] = fits(ask, state, questions) ? await ask(state, questions) : []
        allowed.set(state, score !== undefined && score >= 0 && score <= .2)
      }
      if (allowed.get(state)) continue
      for (const field of fields) if (unique.delete(field.incident)) counts.excluded++
      // The following exchange may still point at this turn's request.
      context.length = 0
    }
  }, 120_000, signal)
}

async function recover(input: unknown, signal: AbortSignal) {
  if (input && typeof input === "object" && "collection" in input) return corroborate(input, signal)
  const request = Schema.decodeUnknownSync(Consent)(input, { onExcessProperty: "error" })
  const from = instant(request.from), until = instant(request.until)
  if (request.repository !== await realpath(".") || !(from < until) || request.files.length > 32)
    throw new Error("Invalid import scope")
  const files = request.files.map(f => typeof f === "string" ? { file: f, repository: request.repository } : f)
  const linked = files.filter(f => f.repository !== request.repository).map(f => f.repository)
  if (linked.length && !request.discovery) throw new Error("Import requires separate origin approval")
  await verifyWorktrees(request.repository, [...linked, ...request.commandWorktrees ?? []])
  const counts: Counts = { unavailable: 0, excluded: 0, duplicates: 0, assessed: 0, withPrior: 0, withActions: 0 }
  const unique = new Map<string, Prompt>()
  const turns: SplitTurn[] = []
  for (const { file: path, repository } of files) {
    signal.throwIfAborted()
    if (repository !== request.repository) await verifyWorktrees(request.repository, [repository])
    const messages = await extract(path, repository, from, until, counts, request.contextConsent === true,
      request.commandWorktrees, request.selectionConsent === true, turns)
      .catch(() => { counts.unavailable++; return [] })
    for (const message of messages) {
      if (unique.has(message.incident)) counts.duplicates++
      else unique.set(message.incident, message)
    }
    if (unique.size > 1000) throw new Error("Narrow the time range")
  }
  await respectTurnLimits(turns, unique, counts, signal)
  if (request.discovery) return discoveryPass([...unique.values()].sort((a,b) => a.at - b.at), counts, signal)
  if (!unique.size) return { counts, leads: [] }
  const choices = await subjects(await loadRules())
  const existing = new Set(choices.map(c => c.id))
  const conflicts = new Map<string, Prompt[]>()
  const reviews = new Set<string>()
  const groups = new Map<string, Lead[]>()
  await withModel(async ask => {
    const checked: Ask = async (state, questions) => {
      signal.throwIfAborted()
      const answers = await ask(state, questions)
      signal.throwIfAborted()
      if (answers.some(a => a === undefined)) throw new Error("Incomplete historical evidence")
      return answers
    }
    checked.model = ask.model
    for (const prompt of [...unique.values()].sort((a, b) => a.at - b.at)) {
      signal.throwIfAborted()
      const found = await recognize([...prompt.prior, {kind: "prompt", text: prompt.text, annotations: prompt.annotations}], choices, checked)
      counts.assessed++
      if (prompt.prior.length) counts.withPrior++
      if (prompt.prior.some(e => e.kind !== "prompt")) counts.withActions++
      if (!found) continue
      if (found.action === "revise" || found.action === "repeat") {
        reviews.add(found.id!)
        continue
      }
      const group = found.id ?? "history-" + prompt.incident
      if (found.action === "conflict") {
        if (!conflicts.has(group)) conflicts.set(group, [])
        conflicts.get(group)!.push(prompt)
        trace("lifecycle", { family: "session", rule: group, action: "conflict", incident: prompt.incident,
          evidence: prompt.session, observation: prompt.text })
        continue
      }
      if (prompt.partial) continue
      if (!found.id) choices.push({ id: group, principle: prompt.text, prior: found.prior, annotations: found.annotations })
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
  }, 120_000, signal)
  signal.throwIfAborted()
  for (const [id, prompts] of conflicts) {
    groups.delete(id)
    if (existing.has(id)) await exclusive(async () => {
      const p = await proposal(id)
      signal.throwIfAborted()
      if (p?.status === "pending") await replace(proposalFile(id), serializeProposal(withObjections(p,
        prompts.map(({ session, incident }) => ({ session, incident, origin: "history", kind: "conflict" })))))
    })
  }
  signal.throwIfAborted()
  const contexts = turnContexts([...unique.values()])
  const leads = [...groups].flatMap(([group, sources]) => sources.map(lead => {
    // The legacy path learns the principle at record time. Keep the entire
    // turn for objections but allow only this source's fields to support it.
    const prompt = unique.get(lead.incident)!
    const turn = prompt.turn && contexts.get(prompt.turn)
    const source = leadToken({ ...lead, passages: prompt.passages,
      ...(turn && { text: turn.text, annotations: turn.annotations, passages: turn.passages, sourceText: prompt.text }) })
    if (!source) throw new Error("Private cache unavailable")
    return { group, existing: lead.id, session: lead.session, source, untrustedExcerpt: lead.text,
      untrustedAnnotations: lead.annotations, untrustedPrior: lead.prior }
  }))
  return { counts, leads, conflicts: [...conflicts.keys()], review: [...reviews] }
}

// A history result contains one-use handles and excerpts. Project the
// outcome of each stage explicitly, never the raw result or input paths.
function traceHistory(result: Awaited<ReturnType<typeof recover>>) {
  if ("seeds" in result) {
    trace("import", { action: "discovery", counts: result.counts, seeds: result.seeds.length })
    return
  }
  if ("assessed" in result) {
    const { assessed, uncertain, duplicates, copied } = result
    trace("import", { action: "corroboration", assessed, uncertain, duplicates, copied, leads: result.leads.length })
    for (const rule of result.unresolved)
      trace("lifecycle", { family: "session", rule, action: "unresolved objection" })
  } else trace("import", { action: "recognition", counts: result.counts, leads: result.leads.length })
  for (const rule of result.review ?? []) trace("lifecycle", { family: "session", rule, action: "needs review" })
  for (const { group: rule, session } of result.leads)
    trace("lifecycle", { family: "session", rule, action: "lead issued", evidence: session })
}

if (import.meta.main) {
  const controller = new AbortController()
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const)
    process.once(signal, () => controller.abort())
  try {
    console.log(JSON.stringify(await capture("history", async () => {
      const result = await recover(await Bun.stdin.json(), controller.signal)
      if (tracing()) traceHistory(result)
      return result
    }, { family: "session" })))
  } catch {
    console.error(controller.signal.aborted ? "History import canceled." :
      "History unavailable. Check explicit consent, exact repository and date range, export size, private cache and model.")
    process.exitCode = 1
  }
}
