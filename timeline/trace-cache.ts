// Read the existing journal only. A reused graph node is one score. To
// estimate avoided work we need the entire originating provider request.
import type { ModelTrace } from "../src/model-trace.ts"
import type { TraceEvent } from "./trace-types.ts"

export type MatchBatch = { ids: string[]; scores: (number|null)[]; promptBatch?: string }
type Origin = MatchBatch & { requests: number; tokens: number|null; cost: number|null }
type Location = { event: string; question: string; check?: string }

export type CacheEvent = Pick<TraceEvent,"id" | "session" | "revision" | "model" | "kind" | "graph" | "steps" | "incremental" | "incomplete">

// Accounting and offline replay must agree on when a recorded batch is
// available. An inherited obligation is never evidence of a score hit.
const matchId = (q: {instructions:string}) => /^Match \[([^\]]+)\]/.exec(q.instructions)?.[1] ?? ""
export function matchBatches(event: CacheEvent, kind: "assessment" | "model") {
  const nodes = new Map(event.graph?.map(n => [n.id,n]))
  const sizes = new Map<string, number>()
  for (const {promptBatch} of nodes.values()) if (promptBatch)
    sizes.set(promptBatch, (sizes.get(promptBatch) ?? 0) + 1)
  // Rebuilding a missing checkpoint can ask the same nodes more than
  // once. Only the last evaluation produced this prompt's saved scores.
  const latest = new Map<string, CacheEvent["steps"][number]>()
  if (sizes.size) for (const step of event.steps) {
    if (step.kind !== kind || !Array.isArray(step.questions) || !step.questions[0]) continue
    const tag = nodes.get(matchId(step.questions[0]))?.promptBatch
    if (tag) latest.set(tag, step)
  }
  const tracked = event.model && event.revision != null && event.incremental !== false
  function complete({ ids, scores, promptBatch }: MatchBatch, source: "asked" | "reused") {
    if (promptBatch && (!tracked || event.kind !== "prompt" || sizes.get(promptBatch) !== ids.length)) return false
    return ids.length > 0 && ids.length === scores.length && ids.every((id,i) => {
      const node = nodes.get(id)
      return node?.source === source && node.promptBatch === promptBatch &&
        scores[i] != null && node.score === scores[i]
    })
  }
  function asked(step: CacheEvent["steps"][number]) {
    if (!Array.isArray(step.questions) || !Array.isArray(step.scores)) return
    const ids = step.questions.map(matchId)
    if (!ids[0]) return
    const promptBatch = nodes.get(ids[0])?.promptBatch
    if (promptBatch && latest.get(promptBatch) !== step) return
    const batch: MatchBatch = { ids, scores:step.scores, promptBatch }
    if (complete(batch, "asked")) return batch
  }
  function carry(batch: MatchBatch) {
    if (batch.promptBatch && event.kind !== "prompt") {
      if (tracked && ["request","result","stop"].includes(event.kind)) return "pending"
      return
    }
    if (complete(batch, "reused")) return "reused"
  }
  return { nodes, asked, carry }
}

export function cacheReport(events: Iterable<CacheEvent>) {
  let asked = 0, reused = 0, linked = 0, avoided = 0, tokens = 0, cost = 0
  let unknownTokens = 0, unpriced = 0, cached = 0, duplicates = 0, requests = 0
  let reviewHits = 0, reviews = 0
  const incompleteMatches: string[] = []
  const prior = new Map<string, { revision: number; model: string; origins: Origin[] }>()
  const first = new Map<string, Location>()
  const repeats: { original: Location; repeat: Location; tokens: number|null }[] = []
  for (const e of events) {
    const batches = matchBatches(e, "model")
    for (const n of batches.nodes.values()) {
      if (n.source === "asked") asked++
      if (n.source === "reused") reused++
    }
    const origins: Origin[] = []
    const last = prior.get(e.session)
    // Only contextual prompt groups can wait through a tool or Stop.
    // Never bridge a retention gap or a missing part of an ordered group.
    if (last && e.revision === last.revision + 1 && e.model === last.model) {
      for (const group of last.origins) {
        const status = batches.carry(group)
        if (!status) continue
        origins.push(group)
        if (status === "pending") continue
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
      const group = batches.asked(step)
      if (!group) continue
      const price = p.inputTokenPrice ?? (p.format === "gemini" && p.model === "gemini-decision-2" ? 1e-7 : undefined)
      const usage = p.requests.every(r => r.tokens != null && r.attempts.length === 1)
        ? p.requests.reduce((n,r) => n + r.tokens!,0) : null
      origins.push({...group, requests:p.requests.length, tokens:usage,
        cost:usage === null || price === undefined ? null : usage * price})
    }
    if (e.model && e.revision != null && origins.length)
      prior.set(e.session, { revision:e.revision, model:e.model, origins })
    else if (e.revision != null || e.kind === "cancel" || e.kind === "prompt") prior.delete(e.session)
  }
  return { asked, reused, linked, avoided, tokens, cost, unknownTokens, unpriced, cached, duplicates, reviewHits, reviews, requests, repeats, incompleteMatches }
}
