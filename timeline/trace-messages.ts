import { delivered } from "./trace-conversations.js"
import { conversationTurns } from "./trace-graph.js"
import type { TraceEvent } from "./trace-types.ts"

// Parse locally. Older Bun installations can still display the original text.
// This representation is only for display, never for replay or storage.
function content(text?: string) {
  if (!text) return null
  try {
    return Bun.markdown?.react?.(text, {}, {
      noHtmlBlocks:true, noHtmlSpans:true, tables:true, strikethrough:true, tasklists:true
    }) ?? text
  } catch {
    return text
  }
}

function message(e: TraceEvent) {
  return {
    id:e.id, text:content(e.event?.text),
    ...e.event?.replyTo && {question:content(e.event.replyTo)},
    selections:e.event?.annotations?.map(a => content(a.assistantSelection))
  }
}

type Preview = (guard: unknown) => string | undefined

function tree(event: TraceEvent, preview?: Preview) {
  const definitions = new Map(event.rules?.map(r => [r.id,r]))
  const output = delivered(event)
  const guard = (value: unknown) => value ? preview?.(value) ?? "Details unavailable" : undefined
  const nodes = event.graph!.map(({id, applicable, source, reason, retained}) => {
    const rule = definitions.get(id)
    const when = guard(rule?.when)
    const match = rule?.match || when || (rule?.parents?.length ? "Any parent matches" :
      rule?.project ? "The turn ends" : "Condition unavailable")
    return {
      id, applicable, source, reason, retained, parents:rule?.parents,
      match:rule?.context && match === "_" ? "Otherwise" : match,
      requires:rule?.match ? when : undefined,
      project:rule?.project, instruction:rule?.body,
      sent:!!(rule?.body && event.sent.includes(id) && output?.includes(rule.body)),
      enforce:guard(rule?.enforce), violation:rule?.criteria?.true
    }
  })
  return {count:new Set(nodes.filter(n => n.applicable === true && !n.retained).map(n => n.id)).size, nodes}
}

export function readingView(events: TraceEvent[], preview?: Preview) {
  return conversationTurns(events).map(({prompt,steps,assessment}) => ({
    ids:steps.map(e => e.id),
    prompt:prompt && message(prompt),
    additions:steps.filter(e => e.kind === "prompt" && e !== prompt).map(message),
    replies:steps.filter(e => e.kind === "stop").map(message),
    tree:assessment && tree(assessment, preview)
  }))
}
