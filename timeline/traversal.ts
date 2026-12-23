import type { Match } from "../session/engine.ts"
import type { Rule } from "../session/types.ts"

// A shared child can have several unresolved parents. Count the child once
// and each originating undecided condition once per event. Never assume
// that a silent instruction is either necessary or irrelevant.
export function traversal(rules:readonly Rule[], nodes:ReadonlyMap<string,Match>) {
  const byId = new Map(rules.map(rule=>[rule.id,rule]))
  const origins = new Set<string>()
  const visited = new Set<string>()
  let blocked = 0, direct = 0, entry = 0, other = 0
  function visit(id:string) {
    if (visited.has(id)) return
    visited.add(id)
    const node = nodes.get(id)
    if (!node || node.applicable!==undefined) return
    if (!node.parentBlocked) { origins.add(id); return }
    for (const parent of byId.get(id)?.parents ?? []) visit(parent)
  }
  for (const rule of rules) {
    const node = nodes.get(rule.id)
    if (!rule.criteria || !node || node.applicable!==undefined) continue
    if (node.parentBlocked) {
      blocked++
      visit(rule.id)
    } else if (node.reason==="Uncertain match") direct++
    else if (node.condition?.result==="unknown") entry++
    else other++
  }
  return {parents:origins.size,blocked,direct,entry,other}
}
