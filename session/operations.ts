import type { Event } from "./types.ts"

// Hook names are exact and case-sensitive. Keep replay examples and scope
// declarations within the same vocabulary as live operations.
export function toolName(value: unknown): value is string {
  return typeof value === "string" && /^[\w.-]{1,150}$/.test(value)
}

export function claudeAgent(tool?: string) {
  return tool === "Agent" || tool === "Task"
}

export function codexDispatch(tool?: string) {
  if (tool === "collaborationspawn_agent") return "agent-started"
  if (tool === "collaborationsend_message" || tool === "collaborationfollowup_task") return "agent-interacted"
}

export function dispatchSignal(tool?: string) {
  return claudeAgent(tool) || tool === "invoke_subagent" ? "agent-started" : codexDispatch(tool)
}

// A message sent to a running agent may never initiate a turn of its own.
export function assignsWork(tool?: string) {
  return !!dispatchSignal(tool) && tool !== "collaborationsend_message"
}

// Only Claude's foreground call carries a completion at result time.
export function foregroundComplete(event: Event) {
  return event.kind === "result" && claudeAgent(event.tool) && !event.incomplete && !!event.call &&
    event.success === undefined && !!event.signals?.includes("agent-completed")
}

// A background completion belongs to the event that observed it.
// Only Claude's explicitly asynchronous calls can span parent turns.
export function agentCompleted(event: Event, events: readonly Event[]) {
  if (event.kind !== "result" || !assignsWork(event.tool) || event.incomplete ||
      !event.call || event.success !== undefined) return false
  const index = events.indexOf(event)
  if (index < 0) return false
  if (foregroundComplete(event)) return true
  const background = claudeAgent(event.tool) && event.signals?.includes("agent-started")
  if (claudeAgent(event.tool) && !background) return false
  for (let i = index + 1; i < events.length; i++) {
    const next = events[i]!
    if (next.kind === "prompt" && !next.continuation && !background) break
    if (next.kind === "stop" && next.signals?.includes("agent-completed") &&
        next.agentCompletions?.includes(event.call)) return true
  }
  return false
}
