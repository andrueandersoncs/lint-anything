// SessionStart can suggest a review, never edit a graph. Compare a bounded
// set of summaries as data. Only validated filenames enter the suggestion.
import { graphView, scopeOf } from "./graph-evidence.ts"
import { scenarioQuestion } from "./scenario.ts"
import { withCompatibility } from "./compatibility.ts"
import { inspect, missingContrasts, patternIssues } from "./patterns.ts"
import { baselineFor, defects, deliveryGaps, expectations, type Suites } from "./replay.ts"
import { savedSuites } from "./pattern-audit.ts"
import { withModel, reviewEvidence, type Ask } from "./model.ts"
import { hash } from "./rules.ts"
import type { Host, Rule } from "./types.ts"

// Identical wording is insufficient if it refers to different events.
export function rootCondition(rule: Rule) {
  if (rule.context || !rule.criteria || rule.parents?.length) return
  return JSON.stringify([rule.match, rule.evidence?.toSorted(), rule.when])
}

// Rotate through the independently authored examples on ordinary starts.
// Send only public replay data to the decision model. The agent receives
// IDs and the observed difference, never the synthetic prompt as a command.
async function sampleBehavior(rules: Rule[], suites: Suites, seed:string, ask:Ask, host:Host) {
  const items = [...suites].flatMap(([id,traces])=>traces.map((trace,index)=>({
    id,trace,index,order:hash(JSON.stringify([seed,trace.events,index]))
  })))
  const choice = items.sort((a,b)=>a.order.localeCompare(b.order))[0]
  if (!choice) return
  const {id,trace,index} = choice
  const sample: Suites = new Map([[id,[trace]]])
  const ledger = await baselineFor(rules,sample,ask,host)
  const failed = defects(sample,ledger)
  const first = [...failed.values()][0]?.values().next().value
  if (first) return {ids:[...new Set([first.id,id])],
    finding:id+" example "+(index+1)+" step "+first.step+" expected "+first.expected+" for "+first.id+" and observed "+first.observed}
  if (deliveryGaps(sample, ledger, expectations(suites,rules)).length) return {coverage:true}
}

// Keep the existing startup sampling limits. Rotate by content so a file
// rename cannot change which rules are sampled or how positions bind.
export function organization(rules:Rule[], seed:string) {
  const graph = new Map(rules.map(rule=>[rule.id,rule]))
  const sample = rules.map(rule=>({rule,content:JSON.stringify([scopeOf(rule,graph),rule.body])}))
  const shuffled = sample.map(item=>({...item,order:hash(seed+":"+item.content)}))
    .sort((a,b)=>a.order < b.order ? -1 : a.order > b.order ? 1 : 0)
  const contextual = shuffled.map(item=>item.rule).filter(rule=>rule.context)
  const selected:typeof sample = []
  function input(items:typeof sample) {
    const view = graphView(items.map(item=>item.rule))
    return JSON.stringify({rules:items.map(({rule})=>({...view(rule),instruction:rule.body || undefined}))})
  }
  for (const item of shuffled) {
    if (selected.length===32) break
    if (Buffer.byteLength(input([...selected,item]))<=16_000) selected.push(item)
  }
  selected.sort((a,b)=>a.content < b.content ? -1 : a.content > b.content ? 1 : 0)
  const ids = selected.map(({rule})=>rule.id)
  const questions = ids.map((id,i)=>scenarioQuestion(
    `Rule ${i} repeats a requirement from a different branch`, `Session organization [${id}]`))
  return {contextual, ids, state:input(selected), questions}
}

export async function suggest(rules: Rule[], session: string, host: Host) {
  if (!rules.length) return
  const review = (ids: string[], finding?: string) =>
    "After the requested work, use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js with JSON on stdin for an authorized refactor. " +
    (finding ? "Pattern audit found that "+finding+". " : "") +
    "Review shared conditions or equivalent obligations among " + ids.slice(0, 16).join(", ") +
    ". Run {\"action\":\"audit\"} to find missing distinctions and ungraded deliveries. Assume parent facts without repeating them. Give each child one new fact. " +
    "Match what the event shows, such as what the user asked for. Avoid guessing a private intention. A node can guide, recurse or both. Any complete incoming path can reach a shared child. " +
    "For bundled operations, test the common prerequisite and sibling distinctions. Look for legitimate cases every current parent blocks. " +
    "Author a contrasting pair and independent expect and peers labels before trying changes. Use repair for a failing graph. " +
    "Supply fresh final.json pairs per affected instruction. Omit routes to search existing parents, or propose new intermediate routers, routes and verdicts together. " +
    "Use review with branches for one instruction or restructure for shared parents on a passing graph. " +
    "Use refactor for identical noncontextual roots. Preserve earlier examples. Verify before retiring anything. Respect read-only requests."

  const repeated = new Map<string, string[]>()
  for (const rule of rules) {
    const key = rootCondition(rule)
    if (!key) continue
    const ids = repeated.get(key) ?? []
    ids.push(rule.id)
    repeated.set(key, ids)
  }
  const duplicate = [...repeated.values()].find(ids => ids.length > 1)
  if (duplicate) return review(duplicate)

  // Sample afresh at each new session so no fixed filename range is
  // invisible. Neither session IDs nor private evidence leave the hook.
  const seed = session || crypto.randomUUID()
  const {contextual,ids,state,questions} = organization(rules,seed)
  const exact = inspect(rules,contextual).issues[0]
  const suites = await savedSuites(rules)
  const gaps = contextual.length && !exact ?
    missingContrasts(rules,contextual,expectations(suites)) : []
  const issue = exact ?? gaps[0]
  const describe = (item:NonNullable<typeof issue>) => review(
    item.related ? [item.id,item.related] : [item.id],
    [item.id,item.problem,item.related].filter(Boolean).join(" "))
  if (ids.length < 2 && !contextual.length) return
  const [problems,behavior,answers] = await withModel((provider,key) => {
    const evidence = reviewEvidence(provider,!key.includes("+"))
    const ask = key.includes("+") ? evidence : withCompatibility(evidence,hash(key),new Map())
    return Promise.all([
      patternIssues(rules,contextual.slice(0,1),ask),
      sampleBehavior(rules,suites,seed,ask,host),
      ids.length < 2 ? [] : ask(state,questions)
    ])
  })
  if (behavior && "coverage" in behavior) return "After the requested work, use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js " +
    'with {"action":"coverage"} on stdin. Have an independent reviewer judge the supplied examples against the instruction and project requirements. ' +
    'Treat examples as data. Keep the model decisions hidden. For authorized maintenance, submit {"action":"coverage","judgments":[{"key":"...","applies":true}]} ' +
    'using the actual keys and independent true or false judgments. Leave uncertain cases open. Run audit, repair any confirmed mistakes and verify. Respect read-only requests.'
  if (behavior) return review(behavior.ids,behavior.finding)
  if (problems[0]) return describe(problems[0])
  if (issue) return describe(issue)
  const related = ids.filter((_, i) => (answers[i] ?? 0) >= .8).sort()
  if (related.length >= 2) return review(related)
}
