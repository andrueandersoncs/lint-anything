// A placement hypothesis comes from real traversal, never the punctuation
// of a question. Parent edges are alternatives, so a missing case may
// need another route to the same effect. The optimizer still replays every
// candidate with the actual child, siblings, enforcement and disclosures.
import { localInput, localQuestion } from "./context.ts"
import { yes, no } from "./enforcement.ts"
import { matches, type Match } from "./engine.ts"
import type { Ask } from "./model.ts"
import { combinations, expectations, prefixes, type Defect, type Suites } from "./replay.ts"
import { validate } from "./rules.ts"
import type { Host, Rule } from "./types.ts"

type Route = {id:string; match:string; parents:string[]}
type Placement = {id:string; parents:string[]; blocked:number; excess:number; options:Route[]}

// Enumerate inclusion-minimal sets of incoming edges that cover all
// missing positives. Picking just the highest-scoring parent can strand
// another case. Never use a failed or unknown parent as a witness.
export function* covers(rows: Set<string>[]): Generator<string[]> {
  if (!rows.length || rows.some(row=>!row.size)) return
  function* visit(open: Set<string>[], picked: string[], witnesses: Set<string>[][],
    excluded: Set<string>): Generator<string[]> {
    if (!open.length) {
      yield picked
      return
    }
    // Each solution belongs to the first member it selects in this row.
    // Later siblings can omit that member, avoiding permutations of the
    // same parent set without scanning all previously emitted solutions.
    const earlier = new Set(excluded)
    for (const id of open[0]!) {
      if (earlier.has(id)) continue
      // Every selected edge must cover at least one case on its own.
      // Adding edges can only remove those witnesses, never restore one.
      const remaining = witnesses.map(group=>group.filter(row=>!row.has(id)))
      if (remaining.every(group=>group.length)) {
        remaining.push(open.filter(row=>row.has(id)))
        yield* visit(open.filter(row=>!row.has(id)), [...picked,id], remaining, earlier)
      }
      earlier.add(id)
    }
  }
  yield* visit(rows,[],[],new Set())
}

export async function placements(rules: Rule[], suites: Suites, failures: Map<string,Map<string,Defect>>, ask: Ask,
  host: Host = "codex") {
  const labels = expectations(suites,rules)
  const targets = new Set<string>()
  for (const [key,rows] of failures) for (const {id,observed} of rows.values()) {
    const actual = typeof observed === "boolean" ? observed : observed === "unknown" ? undefined : observed !== "inapplicable"
    if (labels.get(key)!.get(id) !== actual) targets.add(id)
  }
  const graph = new Map<string,Map<string,Match>>()
  const result: Placement[] = []
  for (const node of rules) {
    const on = node.context?.on
    if (!targets.has(node.id) || !on || node.match === "_") continue
    const parents = node.parents ?? []
    const cases: {wanted:boolean; wrong:boolean; blocked:boolean; open:Set<string>}[] = []
    const seen = new Set<string>()
    for (const traces of suites.values()) for (const trace of traces) for (const {key,events} of prefixes(trace)) {
      const wanted = labels.get(key)?.get(node.id)
      if (wanted === undefined || seen.has(key) || events.at(-1)?.kind !== on) continue
      seen.add(key)
      if (!graph.has(key)) {
        const view = new Map<string,Match>()
        await matches(rules,events,ask,{context:{model:"replay",host},graph:view})
        graph.set(key,view)
      }
      const view = graph.get(key)!, current = view.get(node.id)!
      const open = new Set(rules.filter(r=>r.id!==node.id && r.context?.on===on &&
        view.get(r.id)?.applicable===true).map(r=>r.id))
      cases.push({wanted,wrong:current.applicable!==wanted,blocked:!!current.parentBlocked,open})
    }
    const missed = cases.filter(c=>c.wanted && c.wrong && c.blocked)
    const extra = cases.filter(c=>!c.wanted && c.wrong)
    if (!missed.length && !extra.length) continue
    const options: Route[] = []
    // Adding edges cannot close a false match. In that case place the
    // child under a more specific set of parents covering every positive.
    const required = extra.length ? cases.filter(c=>c.wanted) : missed
    const safe = new Set(rules.filter(r=>r.context?.on===on && r.id!==node.id &&
      !extra.some(c=>c.open.has(r.id))).map(r=>r.id))
    for (const ids of covers(required.map(c=>new Set([...c.open].filter(id=>safe.has(id)))))) {
      const next = {...node,parents:[...new Set([...(extra.length ? [] : parents), ...ids])]}
      try { validate(rules.map(r=>r===node ? next : r)) } catch { continue } // cycles, default and temporal constraints
      options.push({id:node.id,match:node.match,parents:next.parents})
    }
    result.push({id:node.id,parents,blocked:missed.length,excess:extra.length,options})
  }
  return result
}

export function* proposedRoutes(plans: Placement[], rules: Rule[]) {
  const choices = plans.map(p=>p.options).filter(items=>items.length)
  for (const [head,...rest] of combinations(choices)) {
    if (!head) continue
    const routes = [head,...rest] as const
    // Independently legal edges may create a cycle together. Reject that
    // combination without discarding other complete graphs.
    const changes = new Map(routes.map(route=>[route.id,route]))
    try { validate(rules.map(r=>({...r,...changes.get(r.id)}))) } catch { continue }
    yield routes
  }
}

// Infer intermediate levels from the distinctions the examples actually
// require. A positive must satisfy every fact. Each in-scope negative must
// differ on at least one fact. Thus every member of a minimal cover has a
// counterexample that would slip through if that level were dropped.
export async function factorPaths(before:Rule[], leaf:Rule, suites:Suites, alternatives:readonly string[], ask:Ask) {
  const context = leaf.context
  if (!context || context.on==="question" || context.keep || context.later || context.close || leaf.when) return []
  const original = before.find(r=>r.id===leaf.id)
  const routers = before.filter(r=>!r.criteria && !r.when && r.match && r.match!=="_" &&
    Bun.deepEquals(r.context,{on:context.on}) && Bun.deepEquals(r.parents ?? [],leaf.parents ?? []))
  const terms = new Map(routers.map(r=>[r.match,r]))
  for (const match of [...alternatives, original?.match]) if (match && match!=="_" && match!==leaf.match && !terms.has(match))
    terms.set(match,{...leaf,match})
  if (!terms.size) return []
  const rejected = new Map<string,Set<string>>()
  const positives = new Set<string>()
  const labels = expectations(suites)
  const seen = new Set<string>()
  for (const cases of suites.values()) for (const trace of cases) for (const {key,events} of prefixes(trace)) {
    const wanted = labels.get(key)?.get(leaf.id)
    const event = events.at(-1)!
    if (event.kind!==context.on || wanted===undefined || seen.has(key)) continue
    seen.add(key)
    if (leaf.parents?.length) {
      const matched = await matches(before,events,ask,{context:{model:"replay"}})
      if (!leaf.parents.some(p=>matched.get(p)===true)) continue
    }
    if (wanted) positives.add(key)
    else rejected.set(key,new Set())
    for (const [term,rule] of terms) {
      const [score] = await ask(localInput(event),[localQuestion(rule)])
      if (wanted && !yes(score)) terms.delete(term)
      if (!wanted && no(score)) rejected.get(key)!.add(term)
    }
  }
  if (!positives.size) return []
  const rows = [...rejected.values()].map(row=>new Set([...row].filter(t=>terms.has(t))))
  const width = (term:string)=>rows.filter(row=>row.has(term)).length
  return [...covers(rows)].map(cover=>{
    // Start with broader predicates. Prefer existing routers when tied.
    cover.sort((a,b)=>width(a)-width(b) || +!!terms.get(a)!.criteria - +!!terms.get(b)!.criteria)
    const match = cover.pop()!
    const path = cover.map(match=>({match,context:{on:context.on}}))
    return {match,path:path.length ? path : undefined}
  })
}
