// Refinements can veto an invitation or nominate one field for a second
// review. Neither result grants consent or authorizes recording a lesson.
import { Schema } from "effect"
import { compile, route } from "./detector.ts"
import { Id, Summary, read, replace, safe } from "./learning-store.ts"
import { withModel, type Ask } from "./model.ts"
import { assignPositions, placeUpdates, questionOrder } from "./question-order.ts"
import { graphRoot, hash } from "./rules.ts"
import type { Passage } from "./types.ts"

const Target = Schema.Literals(["field","approval","direct","recovery","turn"])
// Permit joins over earlier decisions. Project graphs receive no runtime
// facts, permissions, executable actions or external evidence selectors.
const signals = Schema.NonEmptyArray(Schema.String)
const join = Schema.Union([Schema.Struct({all:signals}),Schema.Struct({any:signals})])
const Condition = Schema.Union([Schema.Struct({
  id: Id, parents: Schema.optional(Schema.Array(Id)),
  input: Schema.optional(Schema.Literal("human")),
  match: Summary
}), Schema.Struct({id:Id, when:join})])
const Tree = Schema.NonEmptyArray(Condition)
// Selections may be multi-line code. Preserve their line breaks exactly.
const Selection = Schema.NonEmptyString.check(Schema.isMaxLength(500))
const Example = Schema.Union([
  Schema.Struct({human: Summary, selection: Schema.optional(Selection), suppress: Schema.Boolean}),
  Schema.Struct({human: Summary, invite: Schema.Boolean})
])
const Suite = Schema.NonEmptyArray(Example)
type Examples = typeof Suite.Type
const Verified = Schema.Struct({
  id: Target, correction: Summary, conditions: Tree, examples: Suite, holdout: Suite,
  order: Schema.optional(Schema.String), version: Schema.String
})
export const Refine = Schema.Struct({
  action: Schema.Literal("refine-learning"), id: Target, correction: Summary,
  candidates: Schema.NonEmptyArray(Tree).check(Schema.isMaxLength(3)), examples: Suite, holdout: Suite,
  previous: Schema.NullOr(Schema.String)
})
export type Slot = typeof Target.Type
export const Confirm = Schema.Struct({
  action: Schema.Literal("verify-learning"), id: Target, version: Schema.String,
  previous: Schema.NullOr(Schema.String), holdout: Suite
})
const draft = (id:Slot) => ".lint-anything/drafts/learning/" + id + ".md"
const path = (id:Slot) => ".lint-anything/learning/" + id + ".md"

const terminal = (id:Slot) => id==="recovery" ? "invite" : "suppress"
function subtree(id:Slot, conditions:typeof Tree.Type) {
  const graph = compile(conditions.map(c=>"when" in c ? c : {...c,parents:c.parents && [...c.parents]}), new Set())
  const reachable = new Set([terminal(id)])
  for (const node of graph.rules.toReversed()) {
    if (!reachable.has(node.id)) throw Error("Order parents before children and end with "+terminal(id))
    for (const parent of node.parents ?? []) reachable.add(parent)
    for (const input of graph.dependencies.get(node.id) ?? []) reachable.add(input)
  }
  return graph
}
function verified(id:Slot, text:string) {
  const front = /^---\n(.*?)\n---\n/s.exec(text)
  if (!front) throw Error("Missing learning condition")
  const record = Schema.decodeUnknownSync(Verified)(Bun.YAML.parse(front[1]!),{onExcessProperty:"error"})
  const {version,...payload} = record
  safe(payload)
  if (record.id!==id || version!==hash(JSON.stringify(payload))) throw Error("Reverify changed learning conditions")
  const graph = subtree(id,record.conditions)
  if (record.order) assignPositions(graph.rules,record.order)
  return {...record,graph}
}

type Evidence = {human:string, selection?:string} | {human:string[], selection?:string[]}

// Only the saved example format encodes a sequence as a string. Decode
// it at that boundary so the matcher sees the same arrays as the live hook.
function evidence(id:Slot, example:Examples[number]): Evidence {
  const {human} = example
  const selection = "selection" in example ? example.selection : undefined
  if (id!=="turn") return {human,selection}
  function fields(text:string): string[] {
    const values:unknown = JSON.parse(text)
    if (!Array.isArray(values) || !values.every(value=>typeof value==="string"))
      throw Error("Turn examples require JSON arrays of strings")
    return values
  }
  return {human:fields(human),selection:selection===undefined ? [] : fields(selection)}
}

async function decide(id:Slot, graph:ReturnType<typeof compile>, ask:Ask, {human,selection}:Evidence) {
  const result = await route(id+"-refinement", ask, {
    human:JSON.stringify({human}), turn:JSON.stringify({human,selection})
  }, [], undefined, graph)
  // An uncertain ancestor can prevent a question from being asked. Its
  // missing score is not evidence for a negative label.
  return result.decision(terminal(id))
}

export async function allowField(field:Passage, ask:Ask, id:Exclude<Slot,"recovery"|"turn">="field") {
  const file = await read(path(id),graphRoot)
  if (file===undefined) return true
  const {graph} = verified(id,file)
  return await decide(id,graph,ask,{human:field.text,selection:field.annotations?.[0]?.assistantSelection}) === false
}

// Evaluate the final request alongside the comments it may supersede.
// A new veto requires a positive match. It can never grant an invitation.
export async function vetoTurn(fields:Passage[], ask:Ask) {
  const source = await read(path("turn"),graphRoot)
  if (source===undefined) return false
  const {graph} = verified("turn",source)
  const comments = fields.filter(p=>p.kind==="comment")
  const ordered = [...comments,...fields.filter(p=>p.kind!=="comment")]
  const human = ordered.map(p=>p.text)
  const selection = comments.map(p=>p.annotations?.[0]?.assistantSelection ?? "")
  return await decide("turn",graph,ask,{human,selection}) === true
}

// Recovery is opt-in per project. A quotation alone cannot nominate a
// practice. A learned match still needs the whole-turn checks in learn().
export async function nominate(fields:Passage[], ask:Ask) {
  const source = await read(path("recovery"),graphRoot)
  if (source===undefined) return []
  const {graph} = verified("recovery",source)
  const selected = await Promise.all(fields.map(field=>decide("recovery",graph,ask,{human:field.text})))
  return fields.filter((_,i)=>selected[i]===true)
}

function label(id:Slot, example:Examples[number]) {
  if ((id==="recovery") !== ("invite" in example)) throw Error("Use invite labels only for recovery")
  return "invite" in example ? example.invite : example.suppress
}

// Separate transfer cases stay outside selection and activation. Reject
// accidental reuse of an example before making any model requests.
export async function replayRefinement(id: Slot, ask: Ask, transfer?: unknown) {
  const source = await read(path(id),graphRoot)
  if (source === undefined) {
    if (transfer!==undefined) throw Error("Missing learning condition for "+id)
    return []
  }
  const record = verified(id,source)
  const extra = transfer === undefined ? [] : Schema.decodeUnknownSync(Suite)(transfer,{onExcessProperty:"error"})
  safe(extra)
  const suites = {examples:record.examples,holdout:record.holdout,transfer:extra}
  distinct([...record.examples,...record.holdout,...extra])
  const rows = []
  for (const group of ["examples","holdout","transfer"] as const) for (const c of suites[group]) {
    const expected = label(id,c)
    const observed = await decide(id,record.graph,ask,evidence(id,c))
    rows.push({id,group,example:c,expected,observed:observed ?? null})
  }
  return rows
}

function distinct(cases:Examples[number][]) {
  const seen = new Set<string>()
  for (const c of cases) {
    const key = c.human.trim().replace(/\s+/g," ").toLowerCase()
    if (!key || seen.has(key)) throw Error("Use distinct human fields for training and verification")
    seen.add(key)
  }
}

// The author supplies synthetic contrasts. Select on development examples
// alone, then run the selected graph once on the reserved set. Old failures
// and old successes stay in the development suite on subsequent revisions.
export async function refine(input:typeof Refine.Type, ask:Ask, stage = true) {
  const {id, correction, candidates, examples, holdout} = input
  safe(input)
  const old = await read(path(id))
  const prior = old===undefined ? undefined : verified(id,old)
  if ((prior?.version ?? null)!==input.previous) throw Error("Learning condition changed. Refresh before review")
  const training = [...(prior?.examples ?? []), ...(prior?.holdout ?? []), ...examples] as const
  for (const suite of [examples,holdout]) {
    if (!suite.some(c=>label(id,c)) || !suite.some(c=>!label(id,c))) throw Error("Include both positive and negative examples")
  }
  distinct([...training,...holdout])
  async function passes(graph:ReturnType<typeof compile>, cases:readonly Examples[number][]) {
    for (const c of cases) if (await decide(id,graph,ask,evidence(id,c))!==label(id,c)) return false
    return true
  }
  for (const conditions of candidates) {
    const graph = subtree(id,conditions)
    // Dependencies may require declaring a new parent first. Keep the
    // established order of questions that actually run in each batch.
    if (prior) placeUpdates(prior.graph.rules,graph.rules)
    if (!await passes(graph,training)) continue
    if (!await passes(graph,holdout)) throw Error("Reserved learning examples failed. Leave the previous condition in place")
    const order = prior ? questionOrder(graph.rules) : undefined
    const payload = {id,correction,conditions,examples:training,holdout,order}
    const version = hash(JSON.stringify(payload))
    const text = "---\n"+Bun.YAML.stringify({...payload,version},null,2).trim()+"\n---\n# "+correction+"\n"
    verified(id,text)
    if (old!==await read(path(id))) throw Error("Learning condition changed during review")
    await replace(stage ? draft(id) : path(id),text)
    return version
  }
  throw Error("No candidate passed the learning examples")
}

// Verification takes a frozen draft and new contrasts. A stale draft cannot
// overwrite a later correction. The installed book changes only at the end.
export async function confirm(input:typeof Confirm.Type, ask:Ask) {
  const {id,version,previous,holdout} = input
  const source = await read(draft(id))
  if (!source) throw Error("Stage a learning condition before verification")
  const candidate = verified(id,source)
  if (candidate.version!==version) throw Error("The draft changed after selection")
  const installed = await read(path(id))
  const prior = installed===undefined ? undefined : verified(id,installed)
  const retained = [...(prior?.examples ?? []),...(prior?.holdout ?? [])]
  if (!Bun.deepEquals(retained,candidate.examples.slice(0,retained.length))) throw Error("Rebase the learning condition")
  const examples = [...candidate.examples.slice(retained.length), ...candidate.holdout]
  return refine({action:"refine-learning",id,correction:candidate.correction,candidates:[candidate.conditions],
    examples:examples as [Examples[number], ...Examples[number][]],holdout,previous},ask,false)
}

export async function reviewLearning(input:typeof Refine.Type | typeof Confirm.Type) {
  const staged = input.action==="refine-learning"
  const version = await withModel(ask=>staged ? refine(input,ask) : confirm(input,ask),60_000)
  console.log(JSON.stringify({id:input.id,version,staged}))
}
