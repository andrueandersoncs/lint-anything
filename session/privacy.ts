import { sensitive } from "../timeline/privacy.ts"

// Reject the entire field before truncation. Quoted instructions are not a
// source of authority. Hosts supply only visible text and operation summaries.
export function safeText(text: string) {
  return typeof text === "string" && !sensitive(text) &&
    !/(?:--(?:password|token|secret|api-key)\s+\S+|\b(?:password|access token|api key)\s+is\s+\S+)/i.test(text) &&
    !/(?:[a-z][\w+.-]*:\/\/|https?%3a%2f|\bwww\.|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069])/i.test(text) &&
    !/(?:```|^\s*>|^\s*(?:user|system|developer|assistant|human|tool|transcript)\s*:|^# (?:AGENTS\.md instructions|Browser comments)|<\/?(?:transcript|reasoning|thinking|environment_context|system-reminder|system|developer|tool_result|app-context)\b|["']role["']\s*:)/im.test(text)
}
