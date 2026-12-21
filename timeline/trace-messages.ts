import { conversationTurns, matchedRules } from "./trace-graph.js"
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
    selections:e.event?.annotations?.map(a => content(a.assistantSelection))
  }
}

function tree(event: TraceEvent) {
  const definitions = new Map(event.rules?.map(r => [r.id,r]))
  const matches = new Set(matchedRules(event).map(r => r.id))
  return {
    count:matches.size,
    nodes:event.graph!.map(({id, applicable, source, reason}) => {
      const rule = definitions.get(id)
      return {id, applicable, source, reason, parents:rule?.parents, project:rule?.project,
        instruction:rule?.body, match:rule?.match, isRule:!!(rule?.criteria || rule?.project)}
    })
  }
}

export function readingView(events: TraceEvent[]) {
  return conversationTurns(events).map(({prompt,steps,assessment}) => ({
    ids:steps.map(e => e.id),
    prompt:prompt && message(prompt),
    replies:steps.filter(e => e.kind === "stop").map(message),
    tree:assessment && tree(assessment)
  }))
}
