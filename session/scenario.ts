// All session decisions ask one question about one observable distinction.
// Keep attribution local. Neither a rule name nor a rubric is evidence.
import type { Question } from "../src/decision-model.ts"
import type { Event, Host } from "./types.ts"

export function scenarioQuestion(scenario: string, label?: string): Question {
  const statement = scenario.trim().replace(/[.?]$/, "")
  if (!statement) throw Error("Missing scenario")
  return { instructions: `Does the input imply the following scenario: ${statement}?`, ...(label && {label}) }
}

// Serialize a positive list of harness fields. Event.text already contains
// the screened human fields, visible reply or bounded operation description.
// Host correlation IDs, signals, prior selections and raw tool output stay local.
export function eventContent(event: Event, host?: Host) {
  const {kind,text,tool,success} = event
  const ag = host === "antigravity"
  if (kind === "prompt") return ag ? {hookEventName:"PreInvocation",lastUserInput:text}
    : {hook_event_name:"UserPromptSubmit",prompt:text}
  if (kind === "stop") return ag ? {hookEventName:"Stop",lastAssistantMessage:text}
    : {hook_event_name:"Stop",last_assistant_message:text}
  const name = kind === "request" ? "PreToolUse" : "PostToolUse"
  const outcome = kind === "result" ? {success} : event.denied ? {denied:true} : {}
  return ag ? {hookEventName:name,toolCall:{name:tool,args:text},...outcome}
    : {hook_event_name:name,tool_name:tool,tool_input:text,...outcome}
}

export function localInput(event: Event, host?: Host) {
  return JSON.stringify(eventContent(event,host))
}
