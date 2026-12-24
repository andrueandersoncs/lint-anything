// Match questions only receive the event. A structural review compares
// conditions and edges. Bind each edge locally, never by a rule filename.
import type { Rule } from "./types.ts"

export function ancestors(rule: Rule, graph: Map<string,Rule>) {
  const ids = new Set(rule.parents)
  for (const id of ids) for (const parent of graph.get(id)!.parents ?? []) ids.add(parent)
  return [...ids].map(id=>graph.get(id)!)
}

// A shared parent gets the same position on every incoming path. References
// outside a sample remain distinct and can never alias one of its members.
export function graphView(nodes: Rule[]) {
  const positions = new Map<string,number>()
  const indexOf = (id:string) => {
    if (!positions.has(id)) positions.set(id,positions.size)
    return positions.get(id)!
  }
  for (const node of nodes) indexOf(node.id)
  return ({id,parents,context,match,when,evidence,matchWindow}:Rule) => ({
    index:indexOf(id), anyParent:parents?.map(indexOf), on:context?.on,
    match, when, keep:context?.keep, later:context?.later,
    close:context?.close && indexOf(context.close), evidence, matchWindow
  })
}

export function scopeOf(node:Rule, graph:Map<string,Rule>) {
  const path = ancestors(node,graph)
  const view = graphView([node,...path])
  return {node:view(node), ancestors:path.map(view)}
}

// Only the subject's effect is being checked. An ancestor can guide as
// well as recurse, but its separate obligation never becomes the child's.
export function obligationOf(rule:Rule, graph:Map<string,Rule>) {
  return {...scopeOf(rule,graph), instruction:rule.body, enforce:rule.enforce,
    compare:rule.context?.compare, checkEvidence:rule.checkEvidence, checkTools:rule.checkTools,
    violation:rule.criteria?.true, compliance:rule.criteria?.false}
}
