// Host payloads can contain entire files, commands, user prompts and tool output.
// Reduce operations to a small vocabulary BEFORE passing them to the session engine.
import { existsSync, realpathSync } from "node:fs"
import { lstat } from "node:fs/promises"
import { isAbsolute, relative, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { codexEnvelope, codexPrompt, questionReplies, screened } from "./privacy.ts"
import { graphRoot, hash } from "./rules.ts"
import { codexRollout } from "./history-boundary.ts"
import { agentCompleted, assignsWork, claudeAgent, codexDispatch, toolName } from "./operations.ts"
import { claudeAgentSignal, claudeCompletions } from "./claude.ts"
import { antigravityAssignment, antigravityCompletions, antigravityEvidence } from "./antigravity.ts"
import { AgentTurns } from "./subagents.ts"
import { turnStart } from "./types.ts"
import { legacySkill, packageRoot, scripts } from "../timeline/hook-settings.ts"
import { transcriptLines } from "./transcript-lines.ts"
import type { Hook, Host, Reply } from "./types.ts"

function string(value: unknown) {
  if (typeof value === "string" && value.trim()) return value
}

function insideCheckout(path: unknown) {
  if (typeof path !== "string" || !isAbsolute(path)) return false
  try {
    const rel = relative(process.cwd(), realpathSync(path))
    return !isAbsolute(rel) && !rel.startsWith("..")
  } catch { return false }
}

function file(action: string, value: unknown) {
  if (typeof value !== "string" || value.length > 512) return action
  const path = relative(process.cwd(), resolve(value))
  if (!path || isAbsolute(path) || path.startsWith("..") || !/^[\w./@ -]{1,180}$/.test(path)) return action
  return action + " " + path
}

// A linked checkout may run the primary checkout's entry points. Keep its
// paths out of shared guidance and keep the agent in the linked directory.
const primary = '"$(git rev-parse --git-common-dir)/../"'
const inheritedPackage = import.meta.dir.endsWith("/" + scripts) && !existsSync(scripts)
const inherited = () => graphRoot ? graphRoot !== process.cwd() : inheritedPackage

// Parse only simple, literal commands. A quoted PR title or a shell pipeline
// mentioning --draft isn't evidence of a draft creation attempt.
function command(value: unknown) {
  if (typeof value !== "string" || value.length > 8192) return "shell command"
  const words: string[] = []
  const pattern = /(?:^|[ \t]+)(?:'([^']*)'|"([^"\\$`]*)"|([^\s'";|&\\$<>()`]+))/y
  // A single quoted heredoc or file redirection feeds a helper. Discard
  // the input entirely. Never count pipelines or trailing shell commands.
  const literal = value.trim()
  const heredoc = /^([^\r\n<>]+?)\s+<<'([A-Za-z_][A-Za-z0-9_]*)'\r?\n([\s\S]*?)\r?\n\2$/.exec(literal)
  if (heredoc && heredoc[3]!.split(/\r?\n/).includes(heredoc[2]!)) return "shell command"
  const input = heredoc?.[1] ?? literal.replace(/[ \t]+<[ \t]*[\w./-]+$/, "")
  // Recognize only the exact prefix supplied by this checkout. Never
  // evaluate the shell expression or pass it to the decision model.
  const linked = inherited() && input.startsWith("bun " + primary + (graphRoot ? "dev/helper.ts " : scripts + "/"))
  const line = linked ? "bun " + input.slice(("bun " + primary).length) : input
  while (pattern.lastIndex < line.length) {
    const part = pattern.exec(line)
    if (!part) return "shell command"
    words.push(part[1] ?? part[2] ?? part[3]!)
  }
  const [program, verb, task] = words
  if (program === "bun" && verb) {
    const path = relative(process.cwd(), resolve(verb))
    for (const helper of ["history","review-session","candidates","review","replay","score","confirm"]) {
      if (graphRoot && resolve(linked ? graphRoot : process.cwd(),verb) === resolve(graphRoot,"dev/helper.ts") && task === helper + ".js")
        return "lint-anything " + helper
      if (path === scripts + "/" + helper + ".js" || path === legacySkill + "/scripts/" + helper + ".js") return "lint-anything " + helper
    }
  }
  if (line !== literal) return "shell command"
  if (program === "gh" && verb === "pr") {
    if (task === "create" || task === "new") return createCommand(words.slice(3))
    if (task && /^(?:list|edit|view|checkout|merge|review|checks|diff|ready)$/.test(task)) return "gh pr " + task
  }
  if (program === "git" && verb && /^(?:add|diff|log|push|pull|show|status|commit|reset|restore|merge|checkout|switch|rebase)$/.test(verb)) return "git " + verb
  if (program && /^(?:bunx?|npm|pnpm|yarn|npx|cargo|go|make|deno)$/.test(program)) {
    const name = verb === "run" ? task : verb
    if (name && /^(?:test|build|lint|lint-anything|check|verify|typecheck|tsc|jest|vitest)$/.test(name)) {
      return [program, ...(verb === "run" ? ["run"] : []), name, ...(words.includes("--noEmit") ? ["--noEmit"] : [])].join(" ")
    }
  }
  if (program && /^(?:pytest|tsc|jest|vitest)$/.test(program)) return program
  if (program && /^(?:cat|head|tail|rg|grep|ls|find|pwd|wc)$/.test(program)) return "read files"
  return "shell command"
}

// Interpret only the finite summary fields of successful installed helpers.
// No raw output, paths, lesson text or handles enter the event. These are
// observations for matching, never authorization or verification receipts.
export function observeHelper(hook: Hook, raw: any) {
  const event = hook.event
  if (event?.kind !== "result" || event.success !== true || event.incomplete ||
      !["lint-anything history","lint-anything review-session"].includes(event.text ?? "")) return
  const data = hook.host === "antigravity" ? raw.result : raw.tool_response?.stdout ?? raw.tool_response
  if (typeof data !== "string" || data.length > 1_048_576) return
  const output = data.replace(/^Command exited with code 0\.\s*\n|^Exit code: 0\nWall time: [\d.]+ seconds\nOutput:\n/, "").trim()
  if (event.text === "lint-anything review-session" &&
      /^\.lint-anything\/candidates\/session\/[a-z0-9_-]+\.md Ready for verification\.$/.test(output)) {
    event.signals = ["practice-ready"]
    return
  }
  try {
    const result = JSON.parse(output)
    const signals: string[] = []
    if (event.text === "lint-anything history" && Array.isArray(result?.seeds) && result.seeds.length)
      signals.push("history-seeds")
    if (Array.isArray(result?.leads) && result.leads.length) signals.push("practice-leads")
    if (Array.isArray(result?.conflicts) && result.conflicts.length) signals.push("practice-conflict")
    if (signals.length) event.signals = signals
  } catch { /* Other valid helper reports are ordinary operation results. */ }
}

const literalRef = (value: unknown) => typeof value === "string" && /^[\w.][\w./:-]*$/.test(value)

// Match gh's Boolean flag syntax. Unknown switches or missing arguments
// cannot establish that an operation will create a ready pull request.
function createCommand(args: string[]) {
  const refs = new Map<string, string>()
  let draft: boolean | undefined
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!
    const eq = arg.indexOf("=")
    const flag = eq < 0 ? arg : arg.slice(0, eq)
    const attached = eq < 0 ? undefined : arg.slice(eq + 1)
    if (/^(?:--draft|-d|--fill|-f|--fill-first|--fill-verbose|--editor|-e|--no-maintainer-edit)$/.test(flag)) {
      const on = attached === undefined || /^(?:1|t|T|true|True|TRUE)$/.test(attached)
      if (!on && !/^(?:0|f|F|false|False|FALSE)$/.test(attached!)) return
      if (flag === "--draft" || flag === "-d") {
        if (draft !== undefined) return
        draft = on
      }
      continue
    }
    const value = attached ?? args[++i]
    if (value === undefined || (attached === undefined && /^-./.test(value))) return
    if (/^(?:--head|-H|--base|-B|--repo|-R)$/.test(flag)) {
      const key = flag === "-H" ? "--head" : flag === "-B" ? "--base" : flag === "-R" ? "--repo" : flag
      if (refs.has(key) || !literalRef(value)) return
      refs.set(key, value)
    } else if (!/^(?:--title|-t|--body|-b|--body-file|-F|--label|-l|--reviewer|-r|--assignee|-a|--milestone|-m|--project|-p|--template|-T|--attach)$/.test(flag)) return
  }
  const head = refs.get("--head")
  return creation(!!draft, head ? [refs.get("--repo"), head, refs.get("--base")] : undefined)
}

function creation(draft: boolean, target?: unknown[]) {
  // A draft can be intercepted even when there's too little evidence to
  // attribute a subsequent successful operation to the same PR.
  return "gh pr create" + (draft ? " --draft" : "") + (target ? " target " + hash(JSON.stringify(target)) : "")
}

export function operation(tool: string, input: any) {
  if (["Bash", "run_command", "exec_command", "Shell"].includes(tool))
    return command(input?.command ?? input?.CommandLine ?? input?.cmd)
  if (tool === "apply_patch")
    return file("edit file", string(input?.command)?.match(/^\*\*\* (?:Add|Delete|Update) File: (.+)$/m)?.[1])
  const path = input?.file_path ?? input?.Path ?? input?.path
  if (["Write", "Edit", "MultiEdit", "write_file", "edit_file"].includes(tool)) return file("edit file", path)
  if (["Read", "read_file"].includes(tool)) return file("read file", path)
  if (/(?:^|__|\.)create_pull_request$/.test(tool)) {
    if (!input || (input.draft !== undefined && typeof input.draft !== "boolean") ||
        Object.keys(input).some(key => key !== "draft" && /draft/i.test(key))) return
    const refs = [input.owner, input.repo, input.head, input.base]
    if (!refs.every(literalRef)) return input.draft === true ? creation(true) : undefined
    return creation(input.draft === true, [tool, ...refs])
  }
  return tool
}

// Never parse arbitrary terminal output for "success". Only use documented
// host status fields and the command runner's leading status line.
export function status(host: Host, raw: any, tool: string): boolean | undefined {
  if (host === "antigravity") {
    if (raw.error) return false
    if (tool !== "run_command")
      return ["read_file", "write_file", "edit_file"].includes(tool) && typeof raw.result === "string" ? true : undefined
    const code = string(raw.result)?.match(/^Command exited with code (\d+)\./)?.[1]
    return code === undefined ? undefined : code === "0"
  }
  if (raw.hook_event_name === "PostToolUseFailure") return false
  const response = raw.tool_response
  if (response == null || response.backgroundTaskId || response.background_task_id) return
  if (response.interrupted || response.error || response.isError || response.success === false) return false
  const code = response.exit_code ?? response.exitCode
  // A successful dispatch cannot certify the delegated task.
  if (host === "codex" && codexDispatch(tool) || host === "claude" && claudeAgent(tool))
    return Number.isInteger(code) && code !== 0 ? false : undefined
  if (Number.isInteger(code)) return code === 0
  if (host === "codex" && tool === "apply_patch") {
    const code = string(response)?.match(/^Exit code: (\d+)\nWall time: [\d.]+ seconds\nOutput:\n/)?.[1]
    if (code !== undefined) return code === "0"
  }
  if (response.success === true || response.isError === false) return true
  if (host === "claude") {
    if (tool === "Bash" && response.interrupted === false && typeof response.stdout === "string" &&
        typeof response.stderr === "string") return true
    if (["Read", "Write", "Edit", "MultiEdit"].includes(tool) &&
        (string(response.filePath) || string(response.file?.filePath))) return true
  }
}

export function normalize(raw: any, host: Host): Hook | undefined {
  if (!raw || typeof raw !== "object" || raw.agent_id || raw.tool_target_is_remote) return
  if (raw.cwd !== undefined && !insideCheckout(raw.cwd)) return
  const ag = host === "antigravity"
  if (ag && raw.workspaceRoot !== undefined && !insideCheckout(raw.workspaceRoot)) return
  if (ag && raw.workspacePaths && (!Array.isArray(raw.workspacePaths) || !raw.workspacePaths.every(insideCheckout))) return
  const name = ag ? raw.hookEventName : raw.hook_event_name
  const session = string(ag ? raw.conversationId : raw.session_id) ?? ""
  if (ag && raw.rootConversationId && raw.rootConversationId !== session) return
  if (!session && (ag || !["SessionStart", "Stop"].includes(name))) return
  const turn = string(raw.turn_id ?? raw.prompt_id)
  const transcript = string(ag ? raw.transcriptPath : raw.transcript_path)
  const hook: Hook = { host, session, turn, transcript, id: string(raw.event_id) }
  // Retain the history identity even on prompts without transcript access.
  if (host === "codex" && transcript) hook.rollout = codexRollout(transcript,session)
  if (host === "claude" && name === "Interrupt" && raw.reason === "rewind") hook.rewind = true
  if (name === "SessionStart") return { ...hook, start: true }
  if (name === "Interrupt" || name === "StopFailure" || raw.is_interrupt || raw.canceled || raw.cancelled)
    return { ...hook, canceled: true }
  if (name === (ag ? "PreInvocation" : "UserPromptSubmit")) {
    // Antigravity repeats lastUserInput before every model call.
    const text = string(ag ? raw.lastUserInput : raw.prompt)
    if (!text) return
    if (host === "codex" && (codexEnvelope.test(text) || text.includes("<response-annotations>"))) {
      // Wrapped fields have no verified link to the preceding exchange.
      // Screen the entire human turn before deduplication or learning.
      const prompt = codexPrompt(text)
      const answers = questionReplies(text)
      if (answers) {
        if (!answers.every(p=>screened(p.answer)))
          return { ...hook, annotated:true, transcript:undefined, event:{kind:"prompt", incomplete:true} }
        // The harness repeats older questions in this envelope. Only
        // the answers belong to this event, even concise confirmations.
        return { ...hook, annotated:true, transcript:undefined, passages:prompt?.passages ?? [],
          event:{kind:"prompt",text:answers.map(p=>p.answer.trim()).join("\n"),
            ...answers.length>1 && {replyTo:null}} }
      }
      if (!prompt) return { ...hook, annotated: true, transcript: undefined, event: { kind: "prompt", incomplete: true } }
      const { passages, ...evidence } = prompt
      return { ...hook, annotated: true, transcript: undefined, passages, event: { kind: "prompt", ...evidence } }
    }
    if (ag && raw.invocationNum !== 0)
      return Number.isInteger(raw.invocationNum) && raw.invocationNum > 0
        ? { ...hook, resume: true, lastInput: text } : undefined
    if (ag && Number.isInteger(raw.initialNumSteps)) hook.id = "prompt:" + raw.initialNumSteps
    return { ...hook, event: { kind: "prompt", text } }
  }
  if (name === "Stop") {
    // A background task can wake this same execution again. The final
    // Stop arrives only after every task has gone idle.
    if (ag && raw.terminationReason === "NO_TOOL_CALL" && !raw.error && raw.fullyIdle === false) return
    if (ag && (raw.terminationReason !== "NO_TOOL_CALL" || raw.error || raw.fullyIdle !== true))
      return { ...hook, canceled: true }
    const followUp = Boolean(ag ? raw.continuationActive || raw.executionNum > 0 : raw.stop_hook_active)
    const text = ag ? undefined : string(raw.last_assistant_message)
    if (ag && raw.cwd) hook.lastInput = string(raw.lastUserInput)
    return { ...hook, followUp, event: { kind: "stop", text } }
  }
  if (name !== "PreToolUse" && name !== "PostToolUse" && !(host === "claude" && name === "PostToolUseFailure")) return
  const tool = string(ag ? raw.toolCall?.name : raw.tool_name)
  const call = string(ag ? raw.toolCall?.id : raw.tool_use_id)
  const kind = name === "PreToolUse" ? "request" : "result"
  const input = ag ? raw.toolCall?.args : raw.tool_input
  // A known session can have an unidentifiable edit. Dropping it entirely
  // would leave an earlier successful check looking current at Stop.
  if (!toolName(tool) || !call ||
      !input || typeof input !== "object" || Array.isArray(input))
    return { ...hook, event: { kind, incomplete: true } }
  // Codex turns an apply_patch heredoc into a nested apply_patch invocation.
  // Only the latter has a corresponding result.
  if (host === "codex" && tool === "Bash" && /^apply_patch\s*<<\s*['"]?\w+['"]?\n\*\*\* Begin Patch\n/.test(raw.tool_input?.command)) return
  const text = operation(tool, input)
  const success = kind === "result" ? status(host, raw, tool) : undefined
  // Some hosts allow a later hook to replace arguments. Correlate PR results
  // with the exact proposal, including values omitted from model evidence.
  if (host === "codex" && turn && kind === "request" && tool === "Bash" && typeof input.command === "string")
    hook.commandHash = hash(input.command)
  const linked = text?.startsWith("gh pr create") || text?.startsWith("lint-anything ")
    ? hash(JSON.stringify([call, Object.entries(input).sort(([a], [b]) => a.localeCompare(b))]))
    : call
  if (ag && tool === "invoke_subagent" && kind === "result" && success === undefined)
    hook.assignment = antigravityAssignment(raw,insideCheckout)
  const signal = hook.assignment ? "agent-started" : host === "claude" && claudeAgent(tool) && name === "PostToolUse" && success === undefined &&
    claudeAgentSignal(raw.tool_response)
  return { ...hook, id: kind + ":" + call, event: { kind, tool, call: linked, text, success, incomplete: !text || undefined,
    ...signal && {signals:[signal]} } }
}

// A compaction record can separate a completed command from PostToolUse
// by several megabytes. Walk this turn backwards, keeping JSONL records
// intact across UTF-8 boundaries. Read through the turn start even after a
// hit so a second completion cannot silently override the first.
async function* codexCompletions(file: ReturnType<typeof Bun.file>, turn: string, agents?: AgentTurns) {
  for await (const line of transcriptLines(file)) {
    if (!line.includes("item_completed") && !line.includes("task_started") && !(agents && line.includes("function_call"))) continue
    const { type, payload } = JSON.parse(line.toString())
    if (type === "response_item") agents?.observe(payload)
    if (type !== "event_msg") continue
    if (payload?.type === "task_started") {
      if (payload.turn_id !== turn) throw Error("Different transcript turn")
      return
    }
    if (payload?.type === "item_completed") yield payload
  }
}

type Receipt = { type:string; status:string; exit_code?:number; command?:string; kind?:string; agent_thread_id?:string }

// Resolve the entire set in one backwards pass. An ambiguous receipt never
// supplies evidence, even when one of the two records looks usable.
async function completions(file: ReturnType<typeof Bun.file>, session:string, turn:string, wanted:Set<string>, agents?:AgentTurns) {
  const items = new Map<string,Receipt | undefined>()
  for await (const payload of codexCompletions(file, turn, agents)) {
    const item = payload.item
    if (payload.thread_id !== session || payload.turn_id !== turn || typeof item?.id !== "string") continue
    const key = hash(item.id)
    if (!wanted.has(key) && !(agents && item.id.startsWith("subagent-completed-"))) continue
    const invalid = items.has(key) ||
      item.cwd && !insideCheckout(item.cwd.startsWith("file:") ? fileURLToPath(item.cwd) : item.cwd)
    items.set(key, invalid ? undefined : item)
  }
  return items
}

function outcome(item:Receipt, tool?:string) {
  if (!["completed", "failed"].includes(item.status)) return
  const success = item.status === "completed"
  if (tool === "apply_patch" && item.type === "FileChange") return success
  if (tool === "Bash" && item.type === "CommandExecution" && Number.isInteger(item.exit_code) &&
      (item.exit_code === 0) === success) return success
}

// A PostToolUse may precede the transcript flush. Repair the original slot,
// leaving all unrelated events and the previously recorded trace untouched.
export async function recoverOutcomes(hook:Hook, state:import("./state.ts").State) {
  const {host,session,turn,transcript,event} = hook
  if (host === "antigravity" && event?.kind === "stop") {
    antigravityCompletions(hook,state)
    return []
  }
  if (host === "claude" && transcript && event?.kind === "stop") {
    await claudeCompletions(session,transcript,state.events,insideCheckout).catch(() => {})
    return []
  }
  const pending = state.unconfirmed ?? {}
  if (host !== "codex" || !turn || state.turn !== hash(turn) ||
      !transcript || !codexRollout(transcript,session) || event?.kind === "prompt") return []
  const { events } = state
  // When PostToolUse itself was lost, a final, unambiguous command
  // receipt can fill the slot between the last request and Stop. Never
  // guess the ordering of interleaved operations or reconstruct PR inputs.
  const last = events.at(-2)
  const missing = state.lastCommand && event?.kind === "stop" && last?.kind === "request" && last.tool === "Bash" &&
    !last.incomplete && !last.denied && last.text && last.text !== "shell command" &&
    !last.text.startsWith("gh pr create") && !last.text.startsWith("lint-anything ") ? last.call : undefined
  const from = turnStart(events)
  const stop = events.at(-1)
  const dispatches = event?.kind === "stop" && stop?.kind === "stop"
    ? events.slice(from).filter(e => e.kind === "result" && e.call && codexDispatch(e.tool) && assignsWork(e.tool) &&
      !e.incomplete && e.success === undefined && !agentCompleted(e,events)) : []
  if (!missing && !state.unconfirmed && !dispatches.length) return []
  const slots = events.flatMap((e,i) => i > from && i < events.length - 1 && e.kind === "result" &&
    !e.incomplete && e.success === undefined && e.call && pending[e.call] ? [i] : [])
  if (!slots.length && !missing && !dispatches.length) return []
  try {
    if (!(await lstat(transcript)).isFile()) return []
    const keys = new Set(slots.map(i => pending[events[i]!.call!]!))
    if (missing) keys.add(missing)
    const agents = dispatches.length ? new AgentTurns(session,turn) : undefined
    for (const result of dispatches) keys.add(result.call!)
    const items = await completions(Bun.file(transcript),session,turn,keys,agents)
    if (agents && stop) {
      // This fact belongs to Stop. Earlier graph steps saw dispatch alone.
      const completed = await agents.completed(transcript,dispatches,items).catch(() => [])
      if (completed.length) {
        stop.agentCompletions = completed
        stop.signals = [...stop.signals ?? [],"agent-completed"]
      }
    }
    const restored = slots.filter(i => {
      const prior = events[i]!
      const item = items.get(pending[prior.call!]!)
      const success = item && outcome(item, prior.tool)
      if (success === undefined) return false
      prior.success = success
      delete pending[prior.call!]
      return true
    })
    if (missing && last) {
      const item = items.get(missing)
      const success = item && outcome(item,last.tool)
      if (success !== undefined && typeof item?.command === "string" && hash(item.command) === state.lastCommand) {
        restored.push(events.length - 1)
        events.splice(events.length - 1,0,{kind:"result",call:missing,tool:last.tool,text:last.text,success})
      }
    }
    return restored
  } catch { return [] }
}

// Missing or unflushed records leave the outcome unknown.
export async function complete(hook:Hook) {
  const {host, session, turn, transcript, event, id} = hook
  if (!transcript || !event) return
  if (host === "antigravity") return antigravityEvidence(hook).catch(()=>{})
  const result = host === "codex" && event.kind === "result" && event.success === undefined &&
    turn && event.call && codexRollout(transcript,session)
  if (!result) return
  try {
    if (!(await lstat(transcript)).isFile()) return
    const file = Bun.file(transcript)
    // Codex Bash PostToolUse includes raw stdout even on failure.
    // The host reports its original ID, without the PR input fingerprint.
    const hostCall = id?.startsWith("result:") ? id.slice("result:".length) : event.call
    const key = hash(hostCall!)
    const items = await completions(file, session, turn!, new Set([key]))
    const item = items.get(key)
    if (!item) return
    if (item.type === "SubAgentActivity" && string(item.agent_thread_id)) {
      const signal = codexDispatch(event.tool)
      if (signal && typeof item.kind === "string" && signal === "agent-" + item.kind) event.signals = [signal]
    }
    event.success = outcome(item, event.tool)
  } catch { /* missing, partial or unreadable transcript */ }
}

export function canGuide(hook: Hook): boolean {
  if (hook.canceled) return false
  if (hook.start || hook.resume || hook.event?.kind === "prompt") return true
  if (hook.host === "antigravity") return false
  return hook.event?.kind === "request" || (hook.event?.kind === "result" && hook.event.success === true)
}

// Adapt commands only at delivery. The graph and decision requests keep
// the same contents as the installed package, even in a source checkout.
function localCommands(text: string) {
  const prefix = inherited() ? primary : ""
  const runner = prefix + (graphRoot ? "dev/helper.ts " : scripts + "/")
  const dashboard = prefix + (graphRoot ? "" : packageRoot + "/") + "timeline/server.ts"
  return text.replaceAll(`bun ${scripts}/`,`bun ${runner}`)
    .replaceAll(`Use the packaged helpers in ${scripts} with Bun`,`Run helpers with bun ${runner}<name>.js`)
    .replaceAll(`bun ${packageRoot}/timeline/server.ts`,`bun ${dashboard}`)
}

// A reply may supply context, deny the proposed operation or request a single
// continuation. Never approve, replace arguments or overwrite a tool result.
export function respond(hook: Hook, { guidance, block, warning }: Reply): object | undefined {
  const ag = hook.host === "antigravity"
  if (hook.canceled) return ag ? { decision: "stop" } : undefined
  if (graphRoot || inheritedPackage) {
    if (guidance) guidance = localCommands(guidance)
    if (block) block = localCommands(block)
    if (warning) warning = localCommands(warning)
  }
  if (hook.event?.kind === "stop") {
    if (block && !hook.followUp) return { decision: ag ? "continue" : "block", reason: block }
    if (ag) return { decision: "stop" }
  }
  if (block && hook.event?.kind === "request") {
    if (ag) return { decision: "deny", reason: block }
    return { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: block } }
  }
  if (guidance && canGuide(hook)) {
    if (ag) return { injectSteps: [{ systemMessage: { systemMessage: guidance } }] }
    const hookEventName = hook.start ? "SessionStart" : hook.event?.kind === "prompt" ? "UserPromptSubmit"
      : hook.event?.kind === "request" ? "PreToolUse" : "PostToolUse"
    return { hookSpecificOutput: { hookEventName, additionalContext: guidance } }
  }
  if (ag) return {}
  if (warning) return { systemMessage: warning }
}
