import { foregroundComplete, toolName } from "./operations.ts"
import { screened, usableContext } from "./privacy.ts"
import type { Event } from "./types.ts"

// Local labels preserve request/result associations without passing host
// identifiers to the decision model or letting them change its cache key.
export function projectEvents(events: readonly Event[]): Event[] {
  const calls = new Map<string, string>()
  return events.map(({kind, text, tool, call, success, denied, incomplete}) => {
    if (!usableContext({kind, text, tool, incomplete}))
      return { kind, incomplete: true }
    if (call && !calls.has(call)) calls.set(call, "op" + (calls.size + 1))
    return { kind, text, tool, call: call && calls.get(call), success, denied }
  })
}

// A view of the current turn's already normalized events, never host payloads.
// Use it to look for learning opportunities, not to prove completeness: an
// unknown outcome or broken pair contributes neither success nor failure.
export function operationSlice(events: readonly Event[], requireComplete = false): Event[] | undefined {
  const prompt = events.findLastIndex(e => e.kind === "prompt")
  if (events[prompt]?.incomplete) return
  const requests = new Map<string, Event | undefined>()
  const completed = new Set<string>()
  for (let i = prompt + 1; i < events.length; i++) {
    const event = events[i]!
    if (event.kind === "stop") {
      if (i !== events.length - 1) return
      break
    }
    const { call, tool, text } = event
    if (!call) continue
    const prior = requests.get(call)
    if (!event.incomplete && !event.denied && toolName(tool) && screened(text, 500)) {
      if (event.kind === "request" && !requests.has(call)) {
        requests.set(call, event)
        continue
      }
      if (event.kind === "result" && prior && !completed.has(call) && typeof event.success === "boolean" &&
          prior.tool === tool && prior.text === text) {
        completed.add(call)
        continue
      }
    }
    // Never salvage a duplicate, mismatched or orphaned call by reusing its ID.
    requests.set(call, undefined)
    completed.delete(call)
  }
  if (!completed.size) return
  // A completed foreground agent is neither a failed nor a successful
  // operation. Other linked actions can still demonstrate a recovery.
  if (requireComplete && events.slice(prompt + 1).filter(e => e.kind === "result" && !foregroundComplete(e)).length !== completed.size) return

  // Keep whole pairs within the replay budget. Preserve request order
  // and completion order even when the agent ran commands in parallel.
  const keep = new Set([...completed].slice(-10))
  const slice: Event[] = []
  for (let i = prompt + 1; i < events.length; i++) {
    const event = events[i]!
    if (event.kind === "stop") break
    if (event.call && keep.has(event.call)) slice.push(event)
  }
  return projectEvents(slice)
}
