import { placeUpdates } from "./question-order.ts"
import { Schema } from "effect"
import { Id, ruleFile, Suite } from "./learning-store.ts"
import { obligationOf } from "./graph-evidence.ts"
import { scenarioQuestion } from "./scenario.ts"
import { rootCondition } from "./maintenance.ts"
import type { Ask } from "./model.ts"
import type { repairControl } from "./replay.ts"
import { isEntryCondition, validate } from "./rules.ts"
import type { Rule } from "./types.ts"

export const Refactor = Schema.Struct({ action: Schema.Literal("refactor"), id: Id, children: Schema.NonEmptyArray(Id) })
export const Context = Schema.Struct({
  on: Schema.Literals(["prompt","request","result","stop","question"]),
  keep: Schema.optional(Schema.Boolean), later: Schema.optional(Schema.Boolean), close: Schema.optional(Id),
  compare: Schema.optional(Schema.Boolean)
})
const Branches = {
  routes: Schema.NonEmptyArray(Schema.Struct({
    id: Id, match: Schema.String, parents: Schema.Array(Id),
    when: Schema.optional(Schema.declare(isEntryCondition)),
    context: Schema.optional(Context),
    evidence: Schema.optional(Schema.NonEmptyArray(Schema.Literals(["prompt", "request", "result", "stop"])))
  })),
  remove: Schema.optional(Schema.Array(Id))
}
export const Restructure = Schema.Struct({
  action: Schema.Literal("restructure"), id: Id, ...Branches,
  alternatives: Schema.optional(Schema.Array(Schema.Struct(Branches))),
  contrasts: Schema.optional(Schema.Record(Id,Suite))
})
// No instruction can be added, deleted, or have its guidance, evidence,
// timing or enforcement guard rewritten during a coordinated repair.
const Edits = {
  routes: Schema.optional(Branches.routes),
  verdicts: Schema.optional(Schema.Record(Id,Schema.NonEmptyArray(Schema.Struct({
    true:Schema.NonEmptyString, false:Schema.NonEmptyString
  }))))
}
export const Repair = Schema.Struct({
  action: Schema.Literal("repair"), id: Id, ...Edits,
  alternatives: Schema.optional(Schema.Array(Schema.Struct(Edits))),
  contrasts: Schema.optional(Schema.Record(Id,Suite))
})
export const Consolidate = Schema.Struct({
  action: Schema.Literal("consolidate"), id: Id, retire: Schema.NonEmptyArray(Id)
})
export type Change = typeof Repair.Type | typeof Refactor.Type | typeof Restructure.Type | typeof Consolidate.Type

export function organize(before: Rule[], change: Change) {
  const { id } = change
  const old = new Map(before.map(rule => [rule.id, rule]))
  const updates: Rule[] = []
  const remove: string[] = []
  const aliases = new Map<string, string>()
  if (change.action === "refactor") {
    const selected = before.filter(r => change.children.includes(r.id))
    const first = selected[0]
    const condition = first && rootCondition(first)
    if (!first || !condition || old.has(id) || selected.length !== change.children.length || selected.length < 2 ||
        selected.some(r => rootCondition(r) !== condition))
      throw new Error("Choose two or more distinct leaves with the same root condition and evidence")
    // The original root already asked the only question. Each instruction
    // keeps its own enforcement and verdict on that exact parent match.
    updates.push({ id, match: first.match, evidence: first.evidence, when: first.when, body: "" },
      ...selected.map(r => ({ ...r, parents: [id], when: undefined, match: "" })))
  } else if (change.action === "restructure" || change.action === "repair") {
    // Preserve every obligation. New nodes can only route. Never silently
    // remove a leaf, erase a conflict or change an evidence dependency.
    for (const { id, match, parents, evidence, when, context } of change.routes ?? []) {
      const current = old.get(id)
      if (change.action === "repair" && current && (when && !Bun.deepEquals(current.when,when) ||
          context && !Bun.deepEquals(current.context,context)))
        throw Error("Keep the event and guard of an existing rule during repair")
      if (current && evidence && !Bun.deepEquals(current.evidence?.toSorted(), evidence.toSorted()))
        throw new Error("Keep existing evidence dependencies unchanged")
      const prior:Rule = current ?? { id, match, body: "", evidence: evidence && [...evidence] }
      updates.push({ ...prior, match, context:context ?? prior.context, when:when ?? prior.when,
        parents:parents.length ? [...parents] : undefined })
    }
    if (change.action === "repair") {
      for (const [id,choices] of Object.entries(change.verdicts ?? {})) {
        const current = old.get(id)
        if (!current?.criteria || choices.length !== 1) throw Error("Choose a verdict for an existing instruction")
        const rule = updates.find(r=>r.id===id)
        if (rule) rule.criteria = choices[0]
        else updates.push({...current,criteria:choices[0]})
      }
    } else for (const key of change.remove ?? []) {
      if (!old.has(key) || old.get(key)!.criteria) throw new Error("Only routing nodes can be removed")
      remove.push(key)
    }
  } else {
    if (!old.get(id)?.criteria) throw new Error("Keep an existing obligation")
    for (const key of change.retire) {
      if (key === id || !old.get(key)?.criteria || before.some(rule => rule.parents?.includes(key) ||
          rule.conflicts?.includes(key)) || old.get(key)!.conflicts?.length || old.get(id)!.conflicts?.length)
        throw new Error("Consolidate independent obligations without dependent rules or conflicts")
      aliases.set(key, id)
      remove.push(key)
    }
  }
  const touched = [...updates.map(r => r.id), ...remove]
  if (new Set(touched).size !== touched.length) throw new Error("List each change once")
  return { updates, remove, aliases }
}

export function revise(before: Rule[], updates: Rule[], remove: string[] = [], leaves: Rule[] = []) {
  // Graphs built in memory can lack the positions assigned by loadRules.
  // Establish their starting order without modifying the baseline.
  const installed = before.map(r => r.position ? r : {...r})
  placeUpdates(before, installed.filter(r => !r.position))
  placeUpdates(installed, updates)
  const after = [...installed.filter(r => !updates.some(u => u.id === r.id) && !remove.includes(r.id)), ...updates]
  // Keep the loader's filename order for validation and delivery.
  after.sort((a, b) => ruleFile(a.id) < ruleFile(b.id) ? -1 : ruleFile(a.id) > ruleFile(b.id) ? 1 : 0)
  // Validate the proposed graph with all selector leaves attached. A parent
  // version changes whenever any ancestor changes, including a moved route.
  const original = validate(before), versions = validate([...after, ...leaves])
  const changed = before.filter(r => original.get(r.id) !== versions.get(r.id))
  const parents = new Set(leaves.flatMap(r => r.parents ?? []))
  const dependencies = changed.filter(r => parents.has(r.id))
  const affected = changed.filter(r => r.criteria)
  return { after, affected, versions, dependencies, parents }
}

export class ScopeMismatch extends Error {}

// A finite regression suite cannot prove that two scopes mean the same
// thing. Require separate model agreement before general graph rewrites.
export async function equivalent(before: Rule[], after: Rule[], affected: Rule[], aliases: Map<string, string>, ask: Ask,
  failures?: Awaited<ReturnType<typeof repairControl>>["failures"]) {
  const original = new Map(before.map(rule=>[rule.id,rule]))
  const proposed = new Map(after.map(rule=>[rule.id,rule]))
  for (const { id } of affected) {
    const scope = {
      original:obligationOf(original.get(id)!,original),
      proposed:obligationOf(proposed.get(aliases.get(id) ?? id)!,proposed)
    }
    // A repair deliberately corrects a documented category of mistakes.
    // Requiring the broken route to remain extensionally identical would
    // reject every newly reachable case. Check the remaining scope and
    // timing independently. Unaffected paths use ordinary equivalence.
    const corrections = [...failures ?? []].flatMap(([key,rows])=>{
      const defect = rows.get(id)
      return defect ? [{events:JSON.parse(key),expected:defect.expected,observed:defect.observed}] : []
    })
    const [same, loss] = corrections.length ? await ask(JSON.stringify({...scope,corrections}), [
      scenarioQuestion("The proposed path fixes the cases demonstrated by the corrections"),
      scenarioQuestion("The proposal changes an obligation outside the demonstrated correction")
    ]) : await ask(JSON.stringify(scope), [
      scenarioQuestion("The original and proposed paths impose the same obligation at the same time"),
      scenarioQuestion("The proposed path changes which situations the obligation covers")
    ])
    if (same === undefined || loss === undefined) throw Error("Incomplete scope assessment")
    if (same < .8 || loss > .2) throw new ScopeMismatch("Unverified scope equivalence for " + id)
  }
}
