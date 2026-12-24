// A replay can change the authored rule. Only the recorded graph assigns
// its position, even when the rule has moved since the event was captured.
/** @param {import("../session/types.ts").Rule} rule */
export function editableRule(rule) {
  const {position, ...definition} = rule
  return definition
}

// Live hooks load session conditions at every assessment, even if their
// only child is a selector that runs at the end of the turn.
export function proposedGraph(rules, replacements, routes) {
  const graph = rules.map(rule => replacements.has(rule.id)
    ? {...replacements.get(rule.id), position:rule.position} : rule)
  graph.push(...routes.values())
  const common = graph.some(r => r.project && r.parents?.includes("@project"))
  const used = graph.filter(rule => common || rule.id !== "@project")
  if (!routes.size) return used
  // Keep filename order for disclosure, independent of model question order.
  const session = used.filter(rule => !rule.id.startsWith("@"))
    .sort((a,b) => a.id + ".md" < b.id + ".md" ? -1 : a.id === b.id ? 0 : 1)
  return [...session, ...used.filter(rule => rule.id.startsWith("@"))]
}

// A provider batch is the only source for the exact ordered items, policy
// and criteria. Don't reconstruct items from file names or run a selector.
export function projectBatch(record, name) {
  const result = record.steps.find(step => step.kind === "artifact" && step.rule === name)
  if (!result?.findings?.length) return
  const batches = record.steps.filter(step => step.kind === "model" && step.source === name &&
    step.questions?.length === result.findings.length && step.scores?.length === result.findings.length &&
    step.scores.every((score, i) => score === (result.findings[i].violates ?? null)))
  if (batches.length === 1) return batches[0]
}

// Accuracy is paired on explicit expected verdicts. Never infer intent
// from an intervention rating, a question annotation or a missing label.
export function evaluateLabels(events, annotations) {
  const byId = new Map(events.map(event => [event.id, event]))
  const expected = new Map()
  for (const label of annotations) {
    if (!label.expected || !label.rule || label.question || !byId.has(label.id)) continue
    const item = byId.get(label.id)
    const targets = item.original.decisions.filter(d => d.project ?
      label.family !== "session" && d.project === label.rule :
      label.family !== "artifact" && d.id === label.rule)
    const d = targets.length === 1 ? targets[0] : undefined
    const candidate = item.candidate?.decisions.find(after => after.id === d?.id)
    const key = JSON.stringify([label.id,d?.id ?? label.family,label.rule])
    const prior = expected.get(key)
    if (prior) {
      if (prior.expected !== label.expected) prior.conflict = true
      continue
    }
    expected.set(key, { event: events.indexOf(item) + 1, rule: label.rule, expected: label.expected,
      recorded: d?.verdict, proposed: item.changed === undefined ||
        d?.project && item.candidate?.unknownProjects?.includes(label.rule) ? undefined : candidate?.verdict })
  }
  return [...expected.values()]
}
