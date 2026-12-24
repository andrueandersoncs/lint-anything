import { traversal } from "./traversal.ts"
// Read the existing journal only. A reused graph node is one score. To
// estimate avoided work we need the entire originating provider request.
import type { ModelTrace } from "../src/model-trace.ts"
import type { TraceEvent } from "./trace-types.ts"

export type MatchBatch = { ids: string[]; scores: (number|null)[]; promptBatch?: string; indexed?: boolean }
type Origin = MatchBatch & { requests: number; tokens: number|null; cost: number|null }
type Location = { event: string; question: string; check?: string }

export type CacheEvent = Pick<TraceEvent,"id" | "session" | "revision" | "model" | "kind" | "graph" | "steps" | "incremental" | "incomplete" | "rules">

// Accounting and offline replay must agree on when a recorded batch is
// available. An inherited obligation is never evidence of a score hit.
const matchId = (q: {instructions:string; label?:string}) => /^Match \[([^\]]+)\]/.exec(q.label ?? q.instructions)?.[1] ?? ""
export function matchBatches(event: CacheEvent, kind: "assessment" | "model") {
  const nodes = new Map(event.graph?.map(n => [n.id,n]))
  const groups = new Map<string, NonNullable<CacheEvent["graph"]>>()
  for (const node of nodes.values()) if (node.promptBatch) {
    if (!groups.has(node.promptBatch)) groups.set(node.promptBatch,[])
    groups.get(node.promptBatch)!.push(node)
  }
  // Rebuilding a missing checkpoint can ask the same nodes more than
  // once. Only the last evaluation produced this prompt's saved scores.
  const latest = new Map<string, CacheEvent["steps"][number]>()
  if (groups.size) for (const step of event.steps) {
    if (step.kind !== kind || !Array.isArray(step.questions) || !step.questions[0]) continue
    const tag = nodes.get(matchId(step.questions[0]))?.promptBatch
    if (tag) latest.set(tag, step)
  }
  const tracked = event.model && event.revision != null && event.incremental !== false
  function complete({ ids, scores, promptBatch, indexed }: MatchBatch, source: "asked" | "reused") {
    if (!ids.length || ids.length !== scores.length) return false
    const peers = promptBatch ? groups.get(promptBatch) : undefined
    if (promptBatch && (!tracked || peers?.length !== ids.length ||
      (event.kind !== "prompt" && !indexed))) return false
    // The exact ordered batch can be reached through different node names.
    // Validate every position and its score. Older traces have no positions
    // and still require the original IDs.
    if (indexed) {
      const positions = new Map(peers?.map(node=>[node.promptIndex,node]))
      return scores.every((score,i)=>{
        const node = positions.get(i)
        return node?.source === source && score != null && node.score === score &&
          (source === "reused" || node.id === ids[i])
      })
    }
    return ids.every((id,i) => {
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
    const indexed = !!promptBatch && groups.get(promptBatch)?.some(node=>node.promptIndex!==undefined)
    const batch: MatchBatch = { ids, scores:step.scores, promptBatch, indexed }
    if (complete(batch, "asked")) return batch
  }
  function carry(batch: MatchBatch) {
    // An ordinary prompt-only match may consume the cached answer during
    // a tool call or Stop. A contextual rule waits for the next prompt.
    // Carry a pending group only if this event did not observe it at all.
    if (complete(batch, "reused")) return "reused"
    if (batch.promptBatch && event.kind !== "prompt" && !groups.has(batch.promptBatch)) {
      if (tracked && ["request","result","stop"].includes(event.kind)) return "pending"
      return
    }
  }
  return { nodes, asked, carry }
}

export function cacheReport(events: Iterable<CacheEvent>) {
  let asked = 0, reused = 0, linked = 0, avoided = 0, tokens = 0, cost = 0
  let unknownTokens = 0, unpriced = 0, cached = 0, duplicates = 0, requests = 0
  let reviewHits = 0, reviews = 0
  const paths = {parents:0,blocked:0,direct:0,entry:0,other:0}
  const reuse = {learning:0,guard:0}
  const calls = {match:0, guard:0, learning:0, other:0}
  const inputs = new Set<string>()
  const predicates = new Set<string>()
  let sameInput = 0, changedPeers = 0, embeddedLabels = 0
  const incompleteMatches: string[] = []
  const prior = new Map<string, { revision: number; model: string; origins: Origin[] }>()
  const first = new Map<string, Location>()
  const repeats: { original: Location; repeat: Location; tokens: number|null }[] = []
  for (const e of events) {
    const batches = matchBatches(e, "model")
    if (e.rules) {
      const counts = traversal(e.rules,batches.nodes)
      for (const key of Object.keys(paths) as (keyof typeof paths)[]) paths[key] += counts[key]
    }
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
      if (step.kind === "reuse" && (step.family === "learning" || step.family === "guard")) reuse[step.family]++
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
          const firstQuestion = ask.questions[r.indices?.[0] ?? 0]
          const label = firstQuestion?.label ?? firstQuestion?.instructions ?? ""
          if (ask.source !== "session") calls.other++
          else if (label.startsWith("Match [")) calls.match++
          else if (label.startsWith("Guard [")) calls.guard++
          else if (label === "Learning") calls.learning++
          else calls.other++
          // Repeated successful inputs are review candidates. They may
          // represent deliberate independent verification. Exclude retries.
          if (!p.key || !r.digest || r.attempts.length !== 1 || !r.indices.length ||
            r.scores.some(s => s == null) || ask.status !== "ok") continue
          const key = p.key + "/" + r.digest
          const index = r.indices[0]!
          const check = ask.source === "session" ?
            /^(Match|Compatible|Conflict|Guard|Violation|Compliance|Resolved) \[/.exec(ask.questions[index]?.label ?? ask.questions[index]?.instructions ?? "")?.[1] : undefined
          const here = {event:e.id, question:batch + "." + (index + 1), check}
          const original = first.get(key)
          if (original) {
            repeats.push({ original, repeat:here, tokens:r.tokens })
            if (check === "Match" && e.incremental === false && e.incomplete) incompleteMatches.push(e.id)
          } else {
            first.set(key,here)
            // Diagnostics only. Neither a common input nor a single common
            // predicate is sufficient evidence to reuse a provider response.
            if ((check==="Match" || check==="Guard") && !r.media?.length) {
              if (r.indices.some(i=>/^(Match|Guard) \[/.test(ask.questions[i]?.instructions ?? ""))) embeddedLabels++
              // Historical receipts can retain a digest without raw input.
              // Never infer that two redacted inputs were identical.
              if (typeof ask.state!=="string" || !r.indices.every(i=>ask.questions[i]?.instructions)) continue
              const input = p.key + "/" + Bun.SHA256.hash(ask.state,"hex")
              if (inputs.has(input)) sameInput++
              inputs.add(input)
              const items = new Set(r.indices.map(i=>{
                const q=ask.questions[i]!
                return input + "/" + Bun.SHA256.hash(JSON.stringify([q.instructions,q.criteria]),"hex")
              }))
              for (const item of items) {
                if (predicates.has(item)) changedPeers++
                predicates.add(item)
              }
            }
          }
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
  return { paths, calls, reuse, sameInput, changedPeers, embeddedLabels, asked, reused, linked, avoided, tokens, cost, unknownTokens, unpriced, cached, duplicates, reviewHits, reviews, requests, repeats, incompleteMatches }
}
