// Local graph metadata. Names retain slots on edits. Paths retain them on renames.
// A publication groups the nodes installed together. Each type of request
// keeps its own ordering within that publication.
import type { Rule } from "./types.ts"
import { scenarioQuestion } from "./scenario.ts"

export const orderFile = ".lint-anything/session/question-order.json"
type Slot = NonNullable<Rule["position"]>

function fingerprint({match,criteria,enforce}: Rule) {
  return Bun.SHA256.hash(JSON.stringify([
    match && match !== "_" ? scenarioQuestion(match).instructions : match,
    criteria?.true, criteria?.false, enforce
  ]),"hex")
}

export function comparePublication(a:Rule,b:Rule) {
  return (a.position?.publication ?? Number.MAX_SAFE_INTEGER) - (b.position?.publication ?? Number.MAX_SAFE_INTEGER)
}

export function comparePosition(a:Rule,b:Rule) {
  return comparePublication(a,b) || (a.position?.index ?? 0) - (b.position?.index ?? 0)
}

// Resolve simultaneous additions by content, never by filename or rule ID.
function initial(a:Rule,b:Rule) {
  return a.match < b.match ? 1 : a.match > b.match ? -1 : fingerprint(a).localeCompare(fingerprint(b))
}

// Two independent branches may end in the same question. Resolve renames
// by the observable path, so an identically worded sibling cannot take an
// existing slot. A partial installation may still be missing a parent.
function paths(rules:Rule[]) {
  const nodes = new Map(rules.map(r=>[r.id,r]))
  const memo = new Map<string,string>()
  const visiting = new Set<string>()
  function path(id:string):string {
    const known = memo.get(id)
    if (known) return known
    const r = nodes.get(id)
    if (!r) return ""
    if (visiting.has(id)) throw Error("Cyclic session rule")
    visiting.add(id)
    const context = r.context && {...r.context,close:r.context.close && path(r.context.close)}
    const key = Bun.SHA256.hash(JSON.stringify([
      fingerprint(r), r.parents?.map(path).sort(), context, r.when, r.evidence, r.checkEvidence, r.checkTools
    ]),"hex")
    visiting.delete(id)
    memo.set(id,key)
    return key
  }
  return path
}

export function assignPositions(rules: Rule[], source?: string) {
  const groups: unknown = source === undefined ? [] : JSON.parse(source)
  if (!Array.isArray(groups)) throw Error("Invalid session question order")
  const named = new Map<string,Slot>()
  const renamed = new Map<string,Slot[]>()
  const ids = new Set(rules.map(r=>r.id))
  for (const [publication,group] of groups.entries()) {
    if (!Array.isArray(group)) throw Error("Invalid session question order")
    for (const [index,entry] of group.entries()) {
      if (!Array.isArray(entry) || entry.length!==2) throw Error("Invalid session question order")
      const [id,key] = entry
      if (typeof id!=="string" || named.has(id) || typeof key!=="string" || !/^[0-9a-f]{64}$/.test(key))
        throw Error("Invalid session question order")
      const slot = {publication,index}
      named.set(id,slot)
      if (ids.has(id)) continue
      if (!renamed.has(key)) renamed.set(key,[])
      renamed.get(key)!.push(slot)
    }
  }
  const path = paths(rules)
  let index = 0
  for (const r of rules.toSorted(initial))
    r.position = named.get(r.id) ?? renamed.get(path(r.id))?.shift() ?? {publication:groups.length,index:index++}
}

export function questionOrder(rules:Rule[]) {
  const groups = new Map<number,[string,string][]>()
  const path = paths(rules)
  for (const r of rules.toSorted(comparePosition)) {
    const {publication} = r.position!
    if (!groups.has(publication)) groups.set(publication,[])
    groups.get(publication)!.push([r.id,path(r.id)])
  }
  return JSON.stringify([...groups.values()],null,2)+"\n"
}

// Revisions keep the slot of the node being edited. Drafts never reserve
// positions in the installed graph. Only publication writes the new order.
export function placeUpdates(before:Rule[], updates:Rule[]) {
  const slots = new Map(before.map(r=>[r.id,r.position]))
  const publication = before.reduce((n,r)=>Math.max(n,(r.position?.publication ?? -1)+1),0)
  let index = 0
  for (const rule of updates.toSorted(initial)) rule.position = slots.get(rule.id) ?? {publication,index:index++}
}
