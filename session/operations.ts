// Hook names are exact and case-sensitive. Keep replay examples and scope
// declarations within the same vocabulary as live operations.
export function toolName(value: unknown): value is string {
  return typeof value === "string" && /^[\w.-]{1,150}$/.test(value)
}

export function dispatchSignal(tool?: string) {
  if (tool === "collaborationspawn_agent") return "agent-started"
  if (tool === "collaborationsend_message" || tool === "collaborationfollowup_task") return "agent-interacted"
}
