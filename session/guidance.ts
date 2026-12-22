import type { Decision, Rule } from "./types.ts"

// Only compete for space when the eligible instructions cannot all fit.
// Preserve filename order on ties and in the assembled message. Neither
// ranking nor the budget changes applicability or judgment.
export function selectGuidance(rules: Rule[], eligible: Set<string>, score?: (id:string) => number) {
  let remaining = 16_000
  const candidates = rules.filter(rule => eligible.has(rule.id))
  if (score && candidates.reduce((n,r) => n + r.body.length, 0) > remaining)
    candidates.sort((a,b) => score(b.id) - score(a.id))
  const selected = new Set<string>()
  for (const rule of candidates) {
    if (rule.body.length > remaining) continue
    remaining -= rule.body.length
    selected.add(rule.id)
  }
  return selected
}

export function undisclosed(decisions: Iterable<Decision>, sent: Set<string>) {
  const eligible = new Set<string>()
  for (const d of decisions) {
    if (d.applicable && !sent.has(d.id)) eligible.add(d.id)
  }
  return eligible
}
