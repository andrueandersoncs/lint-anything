import type { Decision, Rule } from "./types.ts"

// Order matters when instructions compete for space. Review uses the same
// selection as the hook, including after a shared match changes parents.
export function selectGuidance(rules: Rule[], eligible: Set<string>) {
  let remaining = 4000
  const selected = new Set<string>()
  for (const rule of rules) {
    if (!eligible.has(rule.id) || rule.body.length > remaining) continue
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
