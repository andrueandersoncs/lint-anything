// Both agents write JSONL. Read only a bounded tail, skipping instructions,
// reasoning, metadata, images and malformed or partially flushed records.
import { lstat } from "node:fs/promises"
import { redactViewer } from "../timeline/privacy.ts"

// Never forward unrestricted shell output (e.g. environment dumps).
function findings(output: unknown) {
  return typeof output === "string"
    ? output
        .split("\n")
        .filter((line) => /^(violation|review|inconclusive)\s+(?:[0-1]\.\d+|-)\s+/.test(line))
        .join("\n")
    : ""
}

function excerpt(record: any): string {
  const message = record.type === "response_item" ? record.payload : (record.message ?? record)
  if (message?.type === "custom_tool_call" && message.name === "apply_patch") return message.input
  if (message?.type === "function_call_output") return findings(message.output)
  if (message?.type === "function_call" && message.name === "apply_patch") return message.arguments
  if (message?.role !== "user" && message?.role !== "assistant") return ""
  const blocks = Array.isArray(message.content) ? message.content : [message.content]
  const body = blocks
    .map((block: any) => {
      if (typeof block === "string") return block
      if (["text", "input_text", "output_text"].includes(block?.type)) return block.text
      if (block?.type === "tool_result" && typeof block.content === "string") return findings(block.content)
      if (block?.type === "tool_use" && ["Edit", "Write", "MultiEdit"].includes(block.name))
        return JSON.stringify(block.input)
    })
    .filter(Boolean)
    .join("\n")
  if (!body || /^(# AGENTS.md instructions|<environment_context>|<system-reminder>)/.test(body)) return ""
  return message.role + ": " + body
}

export async function recent(path?: string) {
  if (!path || !path.endsWith(".jsonl") || !(await lstat(path)).isFile()) return ""
  const file = Bun.file(path)
  const tail = await file.slice(Math.max(0, file.size - 128 * 1024)).text()
  const parts = []
  for (const line of tail.split("\n").reverse()) {
    try {
      const value = excerpt(JSON.parse(line))
      // Remove private links before either truncation can split a key.
      if (value) parts.unshift(redactViewer(value).slice(-1800))
      if (parts.length >= 8) break
    } catch {
      /* incomplete line */
    }
  }
  return parts.join("\n").slice(-6000)
}
