// Both agents write JSONL. Read only a bounded tail, skipping instructions,
// reasoning, metadata, images and malformed or partially flushed records.
import { lstat, realpath } from "node:fs/promises"
import { isAbsolute, relative } from "node:path"
import { operation } from "../session/hosts.ts"
import { activeRows } from "../session/claude.ts"
import { codexEnvelope, codexPrompt, safeText } from "../session/privacy.ts"

function excerpt(record: any): string {
  const message = record.type === "response_item" ? record.payload : (record.message ?? record)
  // Use the same bounded operation description as the session hook. Patch
  // contents, edit arguments and results are not conversation text.
  if (message?.name === "apply_patch" && ["custom_tool_call", "function_call"].includes(message.type)) {
    const input = message.type === "custom_tool_call" ? { command:message.input } :
      typeof message.arguments === "string" ? JSON.parse(message.arguments) : message.arguments
    return "assistant: " + operation("apply_patch", input)
  }
  if (message?.role !== "user" && message?.role !== "assistant") return ""
  if (message.type !== undefined && message.type !== "message" && message.type !== message.role) return ""
  const blocks = Array.isArray(message.content) ? message.content : [message.content]
  const codexUser = record.type === "response_item" && message.role === "user"
  if (codexUser && blocks.length !== 1) return ""
  const body = blocks
    .map((block: any) => {
      if (typeof block === "string") return block
      if (["text", "input_text", "output_text"].includes(block?.type) && typeof block.text === "string") return block.text
      if (message.role === "assistant" && block?.type === "tool_use" && ["Edit", "Write", "MultiEdit"].includes(block.name))
        return operation(block.name, block.input)
    })
    .filter(Boolean)
    .join("\n")
  if (!body) return ""
  // A later ordinary prompt can revisit a structured turn through this tail.
  // Decode the entire envelope before taking any excerpt. Never treat a
  // quoted envelope in an assistant reply as a new human instruction.
  if (codexEnvelope.test(body) || body.includes("<response-annotations>")) {
    if (!codexUser) return ""
    const prompt = codexPrompt(body)
    return prompt ? "user: " + prompt.text : ""
  }
  if (codexUser && /^\s*(?:<|#{1,3}\s+Context from my IDE\b)/i.test(body)) return ""
  return message.role + ": " + body
}

export async function recent(path: string | undefined, session: string) {
  if (!path || !path.endsWith(".jsonl") || !(await lstat(path)).isFile()) return ""
  const resolved = await realpath(path)
  const file = Bun.file(resolved)
  const head = await file.slice(0, 32768).text()
  const first = JSON.parse(head.split("\n")[0]!)
  const codex = first.type === "session_meta"
  function inside(cwd: string) {
    const path = relative(process.cwd(), cwd)
    return isAbsolute(cwd) && !path.startsWith("..") && !isAbsolute(path)
  }
  if (codex && (first.payload.id !== session || !inside(first.payload.cwd))) return ""

  const start = Math.max(0,file.size - 128 * 1024)
  const raw = await file.slice(start).text()
  const tail = start ? raw.slice(raw.indexOf("\n")+1) : raw
  // A Claude transcript can retain both sides of a rewind. Only walk the
  // current parent chain when UUIDs are available. Older flat logs and
  // Codex's already-selected rollout keep their original line order.
  const structured = !codex && /"parentUuid"\s*:/.test(tail)
  const rows = structured ? [...activeRows(tail,session)] : tail.split("\n")
  const parts = []
  for (const row of rows.reverse()) {
    try {
      const record = structured ? row : JSON.parse(row)
      if (record.cwd && !inside(record.cwd)) return ""
      if (record.sessionId && record.sessionId !== session) return ""
      if (!codex && (!record.cwd || !record.sessionId)) continue
      if (codex && !["response_item","turn_context"].includes(record.type)) continue
      if (record.type === "turn_context" && record.payload.cwd && !inside(record.payload.cwd)) return ""
      if (record.isSidechain || record.isMeta || record.agentId) continue
      const value = excerpt(record)
      // Check the whole field before shortening a visible message.
      if (value && safeText(value.replace(/^(?:assistant|user): /, ""))) parts.unshift(value.slice(-1800))
      if (parts.length >= 8) break
    } catch {
      /* incomplete line */
    }
  }
  return parts.join("\n").slice(-6000)
}
