// Antigravity launches a child asynchronously. PostToolUse identifies the
// child. A separate SYSTEM_MESSAGE on the parent reports the child's reply.
// Neither the launch nor a parent's temporary pause proves completion.
import { lstat } from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { hash } from "./rules.ts"
import { transcriptLines } from "./transcript-lines.ts"
import { agentCompleted } from "./operations.ts"
import { turnStart, type AgentStep, type Hook } from "./types.ts"
import type { State } from "./state.ts"

const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

// Accept only the structured launch receipt returned by invoke_subagent.
// Branch/share can create a worktree under this parent's data directory.
// Only the parent's launch and notification are evidence. We never import
// the child workspace's events or use its checkout to read the response.
export function antigravityAssignment(raw: any, inside: (path:string)=>boolean) {
  if (raw.rootConversationId !== raw.conversationId || typeof raw.result !== "string" ||
      !Number.isSafeInteger(raw.stepIdx) || raw.stepIdx < 0) return
  const match = /^Created the following subagent:\n(\{[\s\S]*?\n\})\n/.exec(raw.result)
  if (!match) return
  try {
    const {conversationId:id,workspaceUris} = JSON.parse(match[1]!)
    const mode = raw.toolCall?.args?.Workspace
    const dir = raw.artifactDirectoryPath
    const isolated = (mode === "branch" || mode === "share") && typeof dir === "string" &&
      basename(dir) === raw.conversationId && basename(dirname(dir)) === "brain" &&
      join(dirname(dirname(dir)),"worktrees",raw.conversationId)
    if (typeof id === "string" && uuid.test(id) && id !== raw.conversationId &&
        Array.isArray(workspaceUris) && workspaceUris.length && workspaceUris.every(uri=>{
          const path = fileURLToPath(uri)
          return isolated ? dirname(path) === isolated : inside(path)
        }))
      return {id:hash(id),step:raw.stepIdx as number}
  } catch { /* Unrecognized receipt */ }
}

type Step = {
  step_index:number; source:string; type:string; status:string; content?:string
  created_at?:string; tool_calls?:unknown[]
}

const notice = /^The following is a <SYSTEM_MESSAGE>[^\n]*\n\n<SYSTEM_MESSAGE>\n\[Message\] timestamp=\S+ sender=system priority=MESSAGE_PRIORITY_HIGH content=Subagent ([\da-f-]+) has gone idle\. This was the subagent's most recent response: \S/i

export async function antigravityEvidence(hook:Hook) {
  const {session,event,transcript} = hook
  const text = event?.kind === "prompt" ? event.text : event?.kind === "stop" ? hook.lastInput : undefined
  if (!text || !event || !transcript || !/^[\w-]+$/.test(session) ||
      !["transcript_full","transcript"].some(name=>transcript.endsWith("/brain/" + session + "/.system_generated/logs/" + name + ".jsonl")) ||
      !(await lstat(transcript)).isFile()) return
  let last:Step | undefined, prompt:Step | undefined
  const finished:AgentStep[] = []
  for await (const line of transcriptLines(Bun.file(transcript))) {
    if (last && !line.includes("USER_INPUT") && !(event.kind === "stop" && line.includes("SYSTEM_MESSAGE"))) continue
    const row:Step = JSON.parse(line.toString())
    last ??= row
    if (row.type === "USER_INPUT") {
      prompt = row
      break
    }
    if (row.type !== "SYSTEM_MESSAGE" || row.source !== "SYSTEM" || row.status !== "DONE" ||
        !Number.isSafeInteger(row.step_index) || row.step_index >= last.step_index) continue
    const child = notice.exec(row.content ?? "")?.[1]
    if (child && uuid.test(child)) finished.push({id:hash(child),step:row.step_index})
  }
  if (!last || prompt?.source !== "USER_EXPLICIT" || prompt.status !== "DONE" ||
      !prompt.content?.startsWith("<USER_REQUEST>\n" + text + "\n</USER_REQUEST>")) return
  if (prompt.created_at) hook.promptStamp = hash(prompt.created_at)
  if (event.kind === "prompt") {
    // When a child wakes its parent, invocationNum starts at zero again.
    // Require the complete prefix through initialNumSteps to prove that
    // the opening user message is earlier than the current invocation.
    if (hook.id === "prompt:" + (last.step_index+1) && last.step_index > prompt.step_index) {
      hook.resume = true
      hook.lastInput = text
      delete hook.event
    }
    return
  }
  if (last.type !== "PLANNER_RESPONSE" || last.source !== "MODEL" || last.status !== "DONE" ||
      last.tool_calls?.length || !(last.step_index > prompt.step_index)) return
  if (typeof last.content === "string" && last.content.trim()) event.text = last.content
  if (finished.length) hook.finishedAgents = finished.filter(e=>e.step > prompt!.step_index)
}

function unique(steps:AgentStep[]) {
  const matched = new Map<string,number | undefined>()
  for (const {id,step} of steps) matched.set(id,matched.has(id) ? undefined : step)
  return matched
}

export function antigravityCompletions(hook:Hook, state:State) {
  const {events,agentAssignments:assignments} = state
  const stop = events.at(-1)
  if (!assignments || !hook.finishedAgents || stop?.kind !== "stop" ||
      (state.history?.stamp && state.history.stamp !== hook.promptStamp)) return
  const launched = unique(Object.values(assignments))
  const finished = unique(hook.finishedAgents)
  const completed:string[] = []
  for (const event of events.slice(turnStart(events))) {
    if (event.kind !== "result" || event.tool !== "invoke_subagent" || !event.call ||
        !event.signals?.includes("agent-started") || event.incomplete || event.success !== undefined ||
        agentCompleted(event,events)) continue
    const child = assignments[event.call]
    if (child && child.step >= (state.history?.step ?? 0) && launched.get(child.id) === child.step &&
        (finished.get(child.id) ?? -1) > child.step)
      completed.push(event.call)
  }
  if (completed.length) {
    stop.agentCompletions = completed
    stop.signals = [...stop.signals ?? [],"agent-completed"]
  }
}
