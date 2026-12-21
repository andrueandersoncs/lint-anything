import {hash} from "../../../session/rules.ts"
import type {TraceEvent} from "../../../timeline/trace-types.ts"

// The journal can evict a prompt independently of its later tool calls.
// A matching call proves the tool hook ran. Its prefix cannot prove an offer.
export function invocation(events:TraceEvent[], call?:string) {
  const last=events.at(-1)
  if (!call || last?.kind!=="request" || last.event?.call!==hash(call)) return "unverified"
  if (events.some(e=>e.kind==="prompt")) return "prompt and tool"
  return last.prefix?.some(e=>e.kind==="prompt") ? "tool with prompt context" : "tool only"
}
