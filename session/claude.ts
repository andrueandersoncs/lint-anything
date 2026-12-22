// Claude Code's Agent result distinguishes a completed foreground run
// from an asynchronous launch. A background task can finish several parent
// turns later. SubagentStop itself can be blocked, so it is not proof.
// https://code.claude.com/docs/en/hooks#agent
import { lstat } from "node:fs/promises"
import { basename } from "node:path"
import { maxTraceBytes } from "../timeline/trace-size.ts"
import { agentCompleted, claudeAgent } from "./operations.ts"
import { hash } from "./rules.ts"
import type { Event } from "./types.ts"

export function claudeAgentSignal(response:any) {
  if (typeof response?.agentId !== "string" || !/^[\w-]+$/.test(response.agentId) ||
      response.error || response.isError || response.is_error || response.interrupted || response.success === false) return
  if (response.status === "async_launched" && response.isAsync !== false) return "agent-started"
  if (response.status === "completed" && !response.isAsync && !response.backgroundTaskId && !response.background_task_id)
    return "agent-completed"
}

// Claude emits either a queued attachment or a system-origin user message.
// A copied notification in normal human, assistant or tool text is not a
// receipt. Read only the machine header, never the report inside <result>.
function notification(row:any) {
  const notice = row.type === "attachment" && row.attachment?.type === "queued_command" &&
    row.attachment.commandMode === "task-notification" ? row.attachment :
    row.type === "user" && row.promptSource === "system" && row.turnOrigin === "task_notification" ? row : undefined
  if (notice?.origin?.kind !== "task-notification" || notice.origin.producer !== "session-task") return
  const text = row.type === "user" ? notice.message?.content : notice.prompt
  if (typeof text !== "string" || !text.trimEnd().endsWith("</task-notification>")) return
  const header = /^<task-notification>\s*<task-id>([\w-]+)<\/task-id>\s*<tool-use-id>([\w-]+)<\/tool-use-id>\s*(?:<output-file>[^<]*<\/output-file>\s*)?<status>([\w-]+)<\/status>/.exec(text)
  if (header) return {agent:header[1]!,call:hash(header[2]!),completed:header[3]==="completed"}
}

// Follow the active parent chain. Rewound branches, copied API request
// bodies and agent sidechains do not participate in the join.
export function* activeRows(text:string, session:string) {
  const parents = new Map<string,any>()
  let tip
  for (const line of text.split("\n")) {
    if (!line || !line.includes('"parentUuid"')) continue
    const row = JSON.parse(line)
    if (row.isSidechain !== false || row.sessionId !== session || typeof row.uuid !== "string") continue
    if (parents.has(row.uuid)) return
    parents.set(row.uuid,row)
    tip = row
  }
  const chain = []
  const visited = new Set<string>()
  while (tip) {
    if (visited.has(tip.uuid)) return
    visited.add(tip.uuid)
    chain.push(tip)
    tip = parents.get(tip.parentUuid)
  }
  yield* chain.reverse()
}

export async function claudeCompletions(session:string, path:string, events:Event[], inside:(path:unknown)=>boolean) {
  const stop = events.at(-1)
  if (!session || basename(path) !== session+".jsonl" || stop?.kind !== "stop" || stop.incomplete) return
  const waiting = events.filter(e => claudeAgent(e.tool) && e.kind === "result" && e.call && !e.incomplete &&
    e.success === undefined && e.signals?.includes("agent-started") && !agentCompleted(e,events))
  if (!waiting.length || !(await lstat(path)).isFile()) return
  const file = Bun.file(path)
  const start = Math.max(0,file.size-maxTraceBytes)
  const tail = await file.slice(start,file.size).text()
  const tasks = new Map(waiting.map(e => [e.call!,{tool:e.tool,requested:false,agent:"",done:false,invalid:false}]))
  const locations = new Map<string,boolean>()
  for (const row of activeRows(start ? tail.slice(tail.indexOf("\n")+1) : tail,session)) {
    if (typeof row.cwd !== "string") continue
    if (!locations.has(row.cwd)) locations.set(row.cwd,inside(row.cwd))
    if (!locations.get(row.cwd)) continue
    const blocks = row.message?.content
    if (Array.isArray(blocks)) for (const block of blocks) {
      if (row.type === "assistant" && block?.type === "tool_use" && typeof block.id === "string") {
        const task = tasks.get(hash(block.id))
        if (!task) continue
        if (task.requested || block.name !== task.tool) task.invalid = true
        task.requested = true
      }
      if (row.type === "user" && block?.type === "tool_result" && typeof block.tool_use_id === "string") {
        const task = tasks.get(hash(block.tool_use_id))
        if (!task) continue
        if (!task.requested || task.agent || blocks.length !== 1 || block.is_error ||
            claudeAgentSignal(row.toolUseResult) !== "agent-started") task.invalid = true
        else task.agent = row.toolUseResult.agentId
      }
    }
    const note = notification(row)
    if (!note) continue
    const task = tasks.get(note.call)
    if (!task) continue
    if (!note.completed || task.done || task.agent !== note.agent) task.invalid = true
    task.done = true
  }
  const calls = [...tasks].flatMap(([id,t]) => t.done && !t.invalid ? [id] : [])
  if (!calls.length) return
  stop.signals = [...stop.signals ?? [],"agent-completed"]
  stop.agentCompletions = calls
}
