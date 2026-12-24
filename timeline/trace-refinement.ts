// A suggestion changes only the evidence for matching. No trace contents
// leave the checkout and no new judgments are requested. Promotion still
// requires the separate authoring review with fresh labeled examples.
import { hash, inCheckScope, loadRules, validate } from "../session/rules.ts"
import type { Rule } from "../session/types.ts"
import type { TraceEvent } from "./trace-types.ts"
import type { replayTrace } from "./trace-replay.ts"
import { editableRule } from "./trace-experiment.js"

export interface Proposal {
  rule: string
  version: string
  examples: string[]
  saved: number
  events: number
}

export async function propose(read: () => TraceEvent[], replay: typeof replayTrace, signal?: AbortSignal) {
  const active = await loadRules()
  const versions = validate(active)
  // A child cannot remove evidence required higher in its path. Validation
  // returns parents before descendants, even for shared branches.
  const byId = new Map(active.map(rule => [rule.id,rule]))
  const promptOnly = new Set<string>()
  const candidates: Rule[] = []
  for (const id of versions.keys()) {
    const rule = byId.get(id)!
    if (rule.parents?.some(parent => !promptOnly.has(parent))) continue
    if (rule.evidence?.every(k => k === "prompt")) promptOnly.add(id)
    else if (rule.criteria) candidates.push(rule)
  }
  if (!candidates.length) return []
  const sessions = new Map<string,TraceEvent[]>()
  for (const e of read()) {
    if (e.host === "helper" || e.kind === "start") continue
    const group = sessions.get(e.session) ?? []
    group.push(e)
    sessions.set(e.session,group)
  }
  const proposals: Proposal[] = []
  for (const rule of candidates) {
    const version = versions.get(rule.id)!
    const examples = [...sessions.values()].filter(rows =>
      rows.some(e => e.versions?.[rule.id] === version))
    // The shortest chronological prefix with both an applicable and an
    // inapplicable example establishes the contrast. Reserve at least one
    // later session for verification. Every occurrence must still agree.
    if (examples.length < 3) continue
    const edit: Rule = { ...editableRule(rule), evidence:["prompt"] }
    const proposal: Proposal = {rule:rule.id, version, saved:0, events:0, examples:[]}
    let positive = false, negative = false, verified = false
    const seen = new Set<string>()
    for (const rows of examples) {
      if (signal?.aborted) throw Error("Canceled")
      const prompt = hash(JSON.stringify(rows.filter(e => e.kind === "prompt").map(e => e.event)))
      if (seen.has(prompt)) break
      seen.add(prompt)
      if (rows[0]?.kind !== "prompt" || rows.at(-1)?.kind !== "stop" ||
          rows.some((e,i) => !e.event || !e.decisions || !e.incremental || e.incomplete || e.skipped ||
            e.versions?.[rule.id] !== version || !e.revision || i && rows[i-1]!.revision!+1 !== e.revision ||
            e.model !== rows[0]!.model)) break
      // Agreement on uncertainty cannot qualify a proposal. A prompt can
      // legitimately await a response, but an applicable rule must receive
      // a real verdict in this conversation, including every held-out one.
      let applied = false, judged = false
      const conclusive = rows.every(row => {
        const decision = row.decisions!.find(d => d.id === rule.id)
        if (decision?.applicable === undefined) return false
        if (!decision.applicable) return decision.verdict === "inapplicable"
        applied = true
        if (decision.verdict === "pass" || decision.verdict === "violation") {
          judged = true
          return true
        }
        // No verdict was due on a prompt, an excluded event or a closed
        // guard. A prior verdict cannot cover an uncertain later check.
        return row.kind === "prompt" || !inCheckScope(rule,row.event!) ||
          row.graph?.find(n => n.id === rule.id)?.enforcement?.[0]?.result === "no"
      })
      if (!conclusive || applied && !judged) break
      // Validate the current graph even when its rule filenames have been
      // reused. Never synthesize a missing answer or send data to fill a gap.
      const result = await replay(rows, {mode:"offline", traversal:"incremental", edits:[edit]}, signal)
      let saved = 0
      const same = result.events.length === rows.length && result.events.every((row,i) => {
        const prior = rows[i]!.graph
        if (row.changed !== false || row.missing || !prior || !row.graph || prior.length !== row.graph.length) return false
        const nodes = new Map(row.graph.map(n => [n.id,n]))
        for (const node of prior) {
          const next = nodes.get(node.id)
          if (!next || node.applicable !== next.applicable) return false
          if (node.source !== "asked" && next.source === "asked") return false
          // A conclusive answer may be cached, inherited from the prompt,
          // or ruled out by traversal. All three avoid the original question.
          if (node.id === rule.id && node.source === "asked" && next.applicable !== undefined &&
              (next.source === "reused" || next.source === "inherited" || next.source === "pruned")) saved++
        }
        return true
      })
      if (!same || !saved) break
      if (positive && negative) verified = true
      positive ||= judged
      negative ||= !applied
      proposal.examples.push(rows[0]!.id)
      proposal.events += rows.length
      proposal.saved += saved
    }
    if (proposal.examples.length === examples.length && verified) proposals.push(proposal)
  }
  return proposals.sort((a,b) => b.saved - a.saved)
}
