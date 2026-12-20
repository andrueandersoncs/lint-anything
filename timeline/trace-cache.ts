// Read the existing journal only. A reused graph node is one score. To
// estimate avoided work we need the entire originating provider request.
import type { ModelTrace } from "../src/model-trace.ts"
import type { TraceEvent } from "./trace-types.ts"

type Origin = { ids: string[]; scores: (number|null)[]; requests: number; tokens: number|null; cost: number|null }
type Location = { event: string; question: string; check?: string }

export type CacheEvent = Pick<TraceEvent,"id" | "session" | "revision" | "model" | "kind" | "graph" | "steps" | "incremental" | "incomplete">

export function cacheReport(events: Iterable<CacheEvent>) {
  let asked = 0, reused = 0, linked = 0, avoided = 0, tokens = 0, cost = 0
  let unknownTokens = 0, unpriced = 0, cached = 0, duplicates = 0, requests = 0
  let reviewHits = 0, reviews = 0
  const incompleteMatches: string[] = []
  const prior = new Map<string, { revision: number; model: string; origins: Origin[] }>()
  const first = new Map<string, Location>()
  const repeats: { original: Location; repeat: Location; tokens: number|null }[] = []
  for (const e of events) {
    const nodes = new Map(e.graph?.map(n => [n.id,n]))
    for (const n of nodes.values()) {
      if (n.source === "asked") asked++
      if (n.source === "reused") reused++
    }
    const origins: Origin[] = []
    const last = prior.get(e.session)
    // The engine replaces its snapshot every revision. Never bridge a
    // retention gap, a new prompt or a missing part of an ordered group.
    if (last && e.kind !== "prompt" && e.revision === last.revision + 1 && e.model === last.model) {
      for (const group of last.origins) {
        if (!group.ids.every((id,i) => nodes.get(id)?.source === "reused" && nodes.get(id)?.score === group.scores[i])) continue
        origins.push(group)
        linked += group.ids.length
        avoided += group.requests
        if (group.tokens === null) unknownTokens += group.requests
        else tokens += group.tokens
        if (group.cost === null) unpriced += group.requests
        else cost += group.cost
      }
    }
    let batch = 0
    for (const step of e.steps) {
      if (step.kind === "compatibility") {
        reviews++
        if (step.reused) reviewHits++
      }
      if (step.kind !== "model") continue
      const ask = step as unknown as ModelTrace
      batch++
      for (const p of ask.providers) {
        cached += p.cached.length
        duplicates += p.duplicates.length
        requests += p.requests.length
        for (const r of p.requests) {
          // Repeated successful inputs are review candidates. They may
          // represent deliberate independent verification. Exclude retries.
          if (!p.key || !r.digest || r.attempts.length !== 1 || !r.indices.length ||
            r.scores.some(s => s == null) || ask.status !== "ok") continue
          const key = p.key + "/" + r.digest
          const index = r.indices[0]!
          const check = ask.source === "session" ?
            /^(Match|Compatible|Conflict|Guard|Violation|Compliance|Resolved) \[/.exec(ask.questions[index]?.instructions ?? "")?.[1] : undefined
          const here = {event:e.id, question:batch + "." + (index + 1), check}
          const original = first.get(key)
          if (original) {
            repeats.push({ original, repeat:here, tokens:r.tokens })
            if (check === "Match" && e.incremental === false && e.incomplete) incompleteMatches.push(e.id)
          } else first.set(key,here)
        }
      }
      if (ask.source !== "session" || ask.status !== "ok" || ask.providers.length !== 1 || !ask.questions.length) continue
      const p = ask.providers[0]!
      if (!p.requests.length || p.cached.length || p.duplicates.length || p.requests.some(r => !r.attempts.length)) continue
      const ids = ask.questions.map(q => /^Match \[([^\]]+)\]/.exec(q.instructions)?.[1] ?? "")
      if (!ids.every((id,i) => id && nodes.get(id)?.source === "asked" &&
        ask.scores[i] != null && nodes.get(id)?.score === ask.scores[i])) continue
      const price = p.inputTokenPrice ?? (p.format === "gemini" && p.model === "gemini-decision-2" ? 1e-7 : undefined)
      const usage = p.requests.every(r => r.tokens != null && r.attempts.length === 1)
        ? p.requests.reduce((n,r) => n + r.tokens!,0) : null
      origins.push({ids, scores:ask.scores, requests:p.requests.length, tokens:usage,
        cost:usage === null || price === undefined ? null : usage * price})
    }
    if (e.model && e.revision != null && origins.length)
      prior.set(e.session, { revision:e.revision, model:e.model, origins })
    else if (e.revision != null || e.kind === "cancel" || e.kind === "prompt") prior.delete(e.session)
  }
  return { asked, reused, linked, avoided, tokens, cost, unknownTokens, unpriced, cached, duplicates, reviewHits, reviews, requests, repeats, incompleteMatches }
}
