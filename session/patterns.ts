// Authoring checks see the graph. Live matches still see only the current
// event and the local question. Never put examples or guidance in this view.
import { route } from "./detector.ts"
import { no } from "./enforcement.ts"
import { ancestors, graphView } from "./graph-evidence.ts"
import type { Ask } from "./model.ts"
import { validate } from "./rules.ts"
import type { Rule } from "./types.ts"

export class PatternError extends Error {
  constructor(message:string, readonly issues:Issue[] = []) { super(message) }
}

function hasQuestion(rule: Rule) {
  return !!rule.match && rule.match !== "_"
}

function key(text: string) {
  return text.trim().replace(/[.!?]+$/, "").replace(/\s+/gu, " ").toLowerCase()
}

export function siblings(a: Rule, b: Rule) {
  return a.id !== b.id && a.context && a.context.on === b.context?.on &&
    (a.parents?.length ? a.parents.some(id => b.parents?.includes(id)) : !b.parents?.length)
}

// A changed parent changes the scope of questions below it, including
// descendants reached through multiple paths and local defaults.
export function changedCases(before: Rule[], after: Rule[], id?: string) {
  const old = validate(before), versions = validate(after)
  return after.filter(r => r.context && (r.id === id || old.get(r.id) !== versions.get(r.id)))
}

export type Issue = { id:string; problem:string; related?:string }
// Multiple parent edges are alternatives. A fact is guaranteed only if
// every possible path supplies it on this event.
function established(rule: Rule, byId: Map<string,Rule>) {
  const memo = new Map<string,Map<string,string>>()
  function facts(node: Rule): Map<string,string> {
    const prior = memo.get(node.id)
    if (prior) return prior
    const paths = node.context?.later ? [] : (node.parents ?? []).map(id=>{
      const parent = byId.get(id)!
      if (parent.context?.on !== rule.context?.on || parent.context?.keep) return new Map<string,string>()
      const known = new Map(facts(parent))
      if (hasQuestion(parent)) known.set(key(parent.match),id)
      return known
    })
    const common = new Map(paths[0])
    for (const term of common.keys()) if (paths.some(path=>!path.has(term))) common.delete(term)
    memo.set(node.id,common)
    return common
  }
  return facts(rule)
}

export function inspect(rules: Rule[], selected: Rule[]) {
  const byId = new Map(rules.map(r=>[r.id,r]))
  const issues: Issue[] = []
  const questions: {rule: Rule; subject: string; path: Rule[]; peers: Rule[]}[] = []
  for (const rule of selected) {
    if (!rule.context || !hasQuestion(rule)) continue
    const path = ancestors(rule,byId)
    const known = established(rule,byId)
    const peers = rules.filter(other=>siblings(rule,other) && hasQuestion(other))
    const subject = rule.match
    const value = key(subject)
    const inherited = known.get(value)
    const duplicate = peers.find(p=>key(p.match) === value &&
      Bun.deepEquals(p.when,rule.when) && !!p.context?.later === !!rule.context!.later &&
      p.context?.close === rule.context?.close)
    if (inherited) issues.push({id:rule.id, problem:"repeats an ancestor", related:inherited})
    else if (duplicate) issues.push({id:rule.id, problem:"duplicates a sibling condition", related:duplicate.id})
    else questions.push({rule, subject, path, peers})
  }
  return {issues,questions}
}

export async function patternIssues(rules: Rule[], selected: Rule[], ask: Ask) {
  const {issues, questions} = inspect(rules, selected)
  const pending = questions.values()
  async function worker() {
    for (const {rule,subject,path,peers} of pending) {
      // Loading by filename should not change the order of sibling text.
      const siblings = peers.map(peer=>({peer,key:JSON.stringify(graphView([rule,...path])(peer))}))
        .sort((a,b)=>a.key < b.key ? -1 : a.key > b.key ? 1 : 0).map(p=>p.peer)
      const view = graphView([rule,...path,...siblings])
      const state = JSON.stringify({subject, node:view(rule), ancestors:path.map(view), siblings:siblings.map(view)})
      const facts = []
      if (path.length) facts.push("nested")
      if (peers.length) facts.push("neighbors")
      const result = await route("pattern",ask,{turn:state,subject:JSON.stringify({subject})},facts)
      // Admission requires evidence that the event can answer the question.
      // An uncertain audit must not authorize a guess about a person's mind.
      if (!no(result.score("private-state"))) issues.push({id:rule.id,problem:
        (result.has("private-state") ? "asserts a private state" : "may assume a private state") +
        ". Describe what was asked, stated or observed"})
      for (const [id,problem] of [
        ["exceptions","lists competing cases. Move the distinctions into the graph"],
        ["compound","bundles separate distinctions. Split the path"],
        ["repeated","restates an inherited condition. Ask only what remains open"],
        ["shared","shares an unrepresented prerequisite. Reuse or insert a common parent"],
        ["imperative","prescribes an action. Put the effect in the instruction"]
      ] as const) if (result.has(id) && !(id==="shared" && result.has("prerequisite"))) issues.push({id:rule.id,problem})
    }
  }
  await Promise.all(Array.from({length:Math.min(4,questions.length)},worker))
  return issues.sort((a,b)=>a.id.localeCompare(b.id) || a.problem.localeCompare(b.problem))
}

export async function checkPatterns(before: Rule[], after: Rule[], ask: Ask, report: string[], id?: string) {
  const changed = changedCases(before,after,id)
  if (!changed.length) return
  const issues = await patternIssues(after,changed,ask)
  const lines = issues.map(i=>i.id+" "+i.problem+(i.related?" "+i.related:""))
  report.push("Pattern review | " + changed.map(r=>r.id).join(", ") + " | " + (lines.join(" | ") || "passed"))
  if (lines.length) throw new PatternError("Pattern review failed. "+lines[0]+
    ". Try branches with match and path, or restructure shared parents.",issues)
}

// Follow a pure router to its first observable effects, stopping at an
// event boundary. A shared child gives no evidence of which parent matched.
function effects(rules: Rule[]) {
  const cache = new Map<string,Set<string>>()
  function first(node:Rule): Set<string> {
    const saved = cache.get(node.id)
    if (saved) return saved
    const result = new Set<string>()
    cache.set(node.id,result)
    if (node.criteria) result.add(node.id)
    else for (const child of rules) {
      if (child.context?.on !== node.context?.on || child.context?.later || !child.parents?.includes(node.id)) continue
      for (const id of first(child)) result.add(id)
    }
    return result
  }
  return first
}

// A generic negative that misses both siblings cannot distinguish them.
export type Expectations = Map<string,Map<string,boolean>>
export function missingContrasts(rules: Rule[], selected: Rule[], expected: Expectations) {
  const gaps = new Map<string,Issue>()
  const first = effects(rules)
  const paths = new Set(selected)
  const byId = new Map(rules.map(r=>[r.id,r]))
  for (const r of paths) for (const id of r.parents ?? []) paths.add(byId.get(id)!)
  for (const a of paths) {
    if (!a.context || !a.parents?.length) continue
    for (const b of rules) {
      if (!siblings(a,b)) continue
      const pair = [a.id,b.id].sort().join(" ")
      if (gaps.has(pair)) continue
      const left = [...first(a)].filter(id=>!first(b).has(id))
      const right = [...first(b)].filter(id=>!first(a).has(id))
      if (!left.length || !right.length) continue
      let found = false
      for (const labels of expected.values()) {
        if (left.some(x=>labels.has(x) && right.some(y=>labels.has(y) && labels.get(x)!==labels.get(y)))) {
          found = true
          break
        }
      }
      if (!found) gaps.set(pair,{id:left[0]!,problem:"needs a labeled contrast with",related:right[0]!})
    }
  }
  return [...gaps.values()]
}
