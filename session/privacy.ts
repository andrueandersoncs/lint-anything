import { redactViewer } from "../timeline/privacy.ts"

// Hosts supply visible text and operation summaries. Keep role and envelope
// boundaries intact. The spelling of a path, address or credential does not
// decide whether a field belongs to this exchange.
export function safeText(text: string) {
  return typeof text === "string" && redactViewer(text) === text &&
    !/(?:^\s*# Response annotations:|<\/?response-annotations\b)/im.test(text) &&
    !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(text) &&
    !/(?:```|^\s*>|^\s*(?:user|system|developer|assistant|human|tool|transcript)\s*:|^# (?:AGENTS\.md instructions|Browser comments)|<\/?(?:transcript|reasoning|thinking|environment_context|system-reminder|system|developer|tool_result|app-context)\b|["']role["']\s*:)/im.test(text)
}

// Codex can put a prior assistant selection, instructions for the client and
// the human's comment in one user_message. Only the comment and request are
// human evidence. Reject broken or nested envelopes instead of sending them.
export function codexAnnotations(value: string) {
  const wrapper = /^(?:# Response annotations:[^<]*)?<response-annotations>([\s\S]*?)<\/response-annotations>(?:\s*## My request:\s*([\s\S]*))?$/.exec(value.trim())
  if (!wrapper) return
  let items: unknown
  try { items = JSON.parse(wrapper[1]!) } catch { return }
  if (!Array.isArray(items) || !items.length) return
  const fields: string[] = []
  for (const item of items) {
    if (typeof item?.text !== "string") return
    if (item.annotation == null || item.annotation === "") continue
    if (typeof item.annotation !== "string" || /^\s*</.test(item.annotation)) return
    if (item.annotation.trim()) fields.push(item.annotation.trim())
  }
  const multiple = fields.length > 1
  const request = wrapper[2]?.trim()
  if (request) fields.push(request)
  // Check for a role or nested envelope split across fields.
  const combined = fields.join("\n")
  if (!fields.length || !safeText(combined) || !safeText(fields.join("")) || request?.startsWith("<")) return
  return { text: combined, request, fields, multiple }
}

// A malformed or quoted envelope is never ordinary human text. This check
// also applies to extracted fields and to any preceding visible reply.
export const codexEnvelope = /#\s*Files mentioned by the user\b|<\/?send_user_message_question_reply\b|["']questionItemId["']\s*:/i
export function screened(text: unknown, limit: number): text is string {
  return typeof text === "string" && !!text.trim() && text.length <= limit && safeText(text) &&
    !/^\s*</.test(text) && !codexEnvelope.test(text)
}

// Codex can attach file paths to an explicit request, or bundle several
// answers together with agent-written questions. Never use the metadata as
// supporting evidence or infer a preference from a bare confirmation.
export function codexFields(value: string): string[] | undefined {
  const body = value.trim()
  if (body.startsWith("# Files mentioned by the user:")) {
    const sections = body.split(/^## My request:[ \t]*\r?$/m)
    if (sections.length !== 2 || !/^# Files mentioned by the user:[ \t]*\r?\n\s*\S/.test(sections[0]!)) return
    return [sections[1]!.trim()]
  }
  const wrapped = /^<send_user_message_question_reply>([\s\S]+)<\/send_user_message_question_reply>$/.exec(body)
  if (!wrapped) return
  let items: unknown
  try { items = JSON.parse(wrapped[1]!) } catch { return }
  if (!Array.isArray(items) || !items.length) return
  const answers: string[] = []
  for (const item of items) {
    if (typeof item?.questionItemId !== "string" || !item.questionItemId.trim() ||
        typeof item.question !== "string" || typeof item.answer !== "string" ||
        Object.keys(item).length !== 3) return
    answers.push(item.answer.trim())
  }
  // Check the envelope boundaries before dropping any field.
  if (!safeText(answers.join("")) || !safeText(answers.join("\n"))) return
  return answers.map(answer => /^(?:y(?:es)?|no?|ok(?:ay)?|sure|approved?|go ahead|proceed|agreed?|do it)[.!\s]*$/i.test(answer) ? "" : answer)
}
