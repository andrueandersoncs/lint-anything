// Both agents write JSONL. Read only a bounded tail, skipping instructions,
// reasoning, metadata, images and malformed or partially flushed records.
import { lstat, realpath } from "node:fs/promises"
import { isAbsolute, relative } from "node:path"
import { safeText } from "../session/privacy.ts"

function excerpt(record: any): string {
  const message = record.type === "response_item" ? record.payload : (record.message ?? record)
  if (message?.type === "custom_tool_call" && message.name === "apply_patch") return message.input
  if (message?.type === "function_call" && message.name === "apply_patch") return message.arguments
  if (message?.role !== "user" && message?.role !== "assistant") return ""
  const blocks = Array.isArray(message.content) ? message.content : [message.content]
  const body = blocks
    .map((block: any) => {
      if (typeof block === "string") return block
      if (["text", "input_text", "output_text"].includes(block?.type)) return block.text
      if (block?.type === "tool_use" && ["Edit", "Write", "MultiEdit"].includes(block.name))
        return JSON.stringify(block.input)
    })
    .filter(Boolean)
    .join("\n")
  if (!body || !safeText(body) || /^(# AGENTS.md instructions|<environment_context>|<system-reminder>)/.test(body)) return ""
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

  const tail = await file.slice(Math.max(0, file.size - 128 * 1024)).text()
  const parts = []
  for (const line of tail.split("\n").reverse()) {
    try {
      const record = JSON.parse(line)
      if (record.cwd && !inside(record.cwd)) return ""
      if (record.sessionId && record.sessionId !== session) return ""
      if (!codex && (!record.cwd || !record.sessionId)) continue
      if (codex && !["response_item","turn_context"].includes(record.type)) continue
      if (record.type === "turn_context" && record.payload.cwd && !inside(record.payload.cwd)) return ""
      if (record.isSidechain || record.isMeta || record.agentId) continue
      const value = excerpt(record)
      // Exclude unsafe messages before either truncation can split a key.
      if (value && safeText(value.replace(/^(?:assistant|user): /, ""))) parts.unshift(value.slice(-1800))
      if (parts.length >= 8) break
    } catch {
      /* incomplete line */
    }
  }
  return parts.join("\n").slice(-6000)
}
