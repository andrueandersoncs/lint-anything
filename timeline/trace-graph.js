// Use the engine's final applicability after parent and compatibility checks.
// Receipts, historical observations and raw scores are separate evidence.
/** @typedef {import("./trace-types.ts").TraceEvent} TraceEvent */
/** @param {TraceEvent} event */
export function matchedRules(event) {
  const applicable = new Set(event.graph?.filter(n => n.applicable === true).map(n => n.id))
  return (event.rules ?? []).filter(r => (r.criteria || r.project) && applicable.has(r.id))
}

// Lay out each independent component separately so unrelated roots do not
// create a single enormous strip. Each DAG node occupies exactly one slot.
export function graphBranches(rules, graph, selected, all) {
  const visible = new Set()
  for (const [id, node] of graph) {
    if (all || node.applicable === true || node.retained || id === selected) visible.add(id)
  }
  const neighbors = new Map()
  const parents = new Map()
  // Set iteration includes ancestors appended during traversal.
  for (const id of visible) {
    const links = (rules.get(id)?.parents ?? []).filter(parent => graph.has(parent))
    parents.set(id, links)
    for (const key of [id, ...links]) {
      visible.add(key)
      if (!neighbors.has(key)) neighbors.set(key, new Set())
    }
    for (const parent of links) {
      neighbors.get(id).add(parent)
      neighbors.get(parent).add(id)
    }
  }
  const depth = new Map()
  function level(id) {
    if (!depth.has(id)) {
      depth.set(id, 0)
      depth.set(id, Math.max(0, ...parents.get(id).map(p => level(p) + 1)))
    }
    return depth.get(id)
  }
  const components = []
  for (const root of visible) {
    const ids = new Set([root])
    const rows = []
    for (const id of ids) {
      visible.delete(id)
      for (const neighbor of neighbors.get(id)) if (visible.has(neighbor)) ids.add(neighbor)
      ;(rows[level(id)] ??= []).push(id)
    }
    const matched = [...ids].some(id => graph.get(id).applicable === true)
    components.push({ matched, rows })
  }
  return components.sort((a, b) => Number(b.matched) - Number(a.matched))
}

// Retained history can begin midway through a turn. Never infer prompt
// boundaries from tool counts, elapsed time or the presence of a reply.
/** @param {TraceEvent[]} records */
export function conversationTurns(records) {
  /** @type {{prompt?: TraceEvent, assessment?: TraceEvent, steps: TraceEvent[]}[]} */
  const turns = []
  for (const event of records) {
    const start = event.kind === "prompt" && !event.continuation && !event.event?.continuation
    if (start || !turns.length) turns.push({ prompt: start ? event : undefined, steps: [] })
    const turn = turns.at(-1)
    turn.steps.push(event)
    if (!turn.assessment && event.graph?.length) turn.assessment = event
  }
  return turns
}
