import { verifyRecovery } from "./recovery.ts"
import { corroborates, practiceScopeOf, proposalScope } from "./relationships.ts"
import { Confirm, Refine, reviewLearning } from "./refinements.ts"
// Agent-facing JSON helper. No selectors, tools or instructions recovered from
// examples are ever run. Verification uses the same decision path as live hooks.
import { Schema } from "effect"
import { checkFeedbackScope } from "../learning/maintenance.ts"
import { loadProjectRules } from "../learning/project-rules.ts"
import { hasSavedMatches, replayMatches, savedMatches } from "../learning/project-review.ts"
import { claim, peek, withCache } from "../timeline/private-cache.ts"
import { sessionLearned } from "../timeline/sessions.ts"
import { capture, eventFields, trace } from "../timeline/trace.ts"
import { PendingReviews, publishCompatibility, reviewCompatibility, withCompatibility } from "./compatibility.ts"
import { assessPrinciples, overlaps, supportingPassage } from "./discovery.ts"
import { checkCurrent, feedbackEvidence, leadScope, passageKeys, recordedPassages, rememberPassages, subjects, type Lead } from "./learning.ts"
import { Extract, extract, verifyObservation, verifyTurnLimits } from "./live-practices.ts"
import {
  decodeSuite, examplesFile, exclusive, fingerprint, Id, proposal, proposalFile, publish, read, ready, replace,
  ruleFile, safe, serializeProposal, Session, Suite, Summary, today, verifyTraces, withObjections,
  type Proposal, type Trace
} from "./learning-store.ts"
import { reviewEvidence, withModel, type Ask } from "./model.ts"
import { screened } from "./privacy.ts"
import { factorPaths, placements, proposedRoutes } from "./placement.ts"
import { audit } from "./pattern-audit.ts"
import { checkPatterns, PatternError } from "./patterns.ts"
import { combinations, repairComparison, repairControl, checkContrasts, expectations, Mismatch, NoCandidate, optimize, replay, reviewDraft, timely, verifyFresh, type Suites } from "./replay.ts"
import { Context, Consolidate, equivalent, organize, Refactor, Repair, Restructure, revise, ScopeMismatch, type Change } from "./restructure.ts"
import { conditionPath, hash, isGuard, loadRules, parseRule, projectNodes, serialize } from "./rules.ts"
import type { Rule } from "./types.ts"

const Record = Schema.Struct({
  action: Schema.Literal("record"), id: Id, session: Session, source: Schema.String,
  principle: Summary, scope: Summary, examples: Suite, observation: Schema.optional(Summary)
})
const Path = Schema.optional(Schema.NonEmptyArray(Schema.Struct({
  match: Schema.Union([Summary, Schema.Literal("")]), context: Context, when: Schema.optional(Schema.declare(isGuard))
})))
const Alternatives = {
  matches: Schema.Array(Schema.NonEmptyString).check(Schema.isMaxLength(3)),
  guards: Schema.optional(Schema.Array(Schema.NullOr(Schema.declare(isGuard))).check(Schema.isMaxLength(3))),
  criteria: Schema.Array(Schema.Struct({ true: Schema.NonEmptyString, false: Schema.NonEmptyString }))
    .check(Schema.isMaxLength(3))
}
const Review = Schema.Struct({
  action: Schema.Literal("review"), id: Id, path: Path,
  matches: Schema.optional(Alternatives.matches), guards: Alternatives.guards,
  criteria: Schema.optional(Alternatives.criteria),
  branches: Schema.optional(Schema.Array(Schema.Struct({
    match: Summary, parents: Schema.optional(Schema.Array(Id)), path: Path
  })))
})
const Replay = Schema.Struct({ action: Schema.Literal("replay"), id: Id, path: Path })
const Optimize = Schema.Struct({ action: Schema.Literal("optimize"), id: Id, path: Path, ...Alternatives })
const Audit = Schema.Struct({ action:Schema.Literal("audit") })
const Request = Schema.Union([Audit, Confirm, Refine, Extract, Record, Review, Replay, Optimize, Refactor, Repair, Restructure, Consolidate])

async function record(input: typeof Record.Type) {
  const { id, session, source, principle, scope, examples } = input
  safe([principle, scope])
  const old = await proposal(id)
  if (old && (old.status !== "pending" || old.expires <= today()))
    throw new Error("Closed or expired proposal")
  if ((await loadRules()).some(r => r.id === id)) throw new Error("Review the existing rule")
  const key = leadScope(session)
  const lead = withCache("read", db => {
    const held = peek<Lead>(db, key, source)
    if (held) checkCurrent(db, held)
    return held
  })
  if (!lead || (lead.origin==="history" && (!lead.principle || !lead.passage)) || lead.session !== session || (lead.id && lead.id !== id))
    throw new Error("Missing or unrelated feedback source")
  if (input.observation !== undefined && !lead.operations) throw Error("Missing recovery evidence")
  if (lead.operations && old && old.principle !== principle) throw Error("Use the existing practice")
  if (lead.principle && (lead.principle !== principle || old && old.principle !== principle))
    throw new Error("Use the verified principle for this source")
  if (lead.when && lead.when !== scope) throw new Error("Keep the verified task scope for this source")
  if (lead.action !== "conflict" && old?.procedural && !lead.principle && !lead.operations)
    throw new Error("Corroborate this practice and its scope before recording")

  const save = (next?: Proposal) => publish([{ id, old, next }], db => {
    checkCurrent(db, lead)
    if (!claim(db, key, source)) throw new Error("Expired feedback")
    if (next && !lead.operations && lead.action !== "conflict" && (lead.principle || lead.procedural || lead.passages)) rememberPassages(db, id, lead)
  })
  if (lead.action === "conflict" && old) {
    const summary = principle + " — " + scope
    const context = screened(summary, 500) ? summary : undefined
    await save(withObjections(old, [{ kind: "conflict", session, incident: lead.incident, origin: lead.origin, scope: context }]))
    trace("lifecycle", { family: "session", rule: id, action: "conflict", status: "conflicted", support: old.evidence.length,
      incident: lead.incident, evidence: session, scope: context })
    return console.log("Conflicted. Do not promote.")
  }
  if (lead.action !== "candidate" && lead.action !== "direct") throw new Error("Not supporting feedback")
  // Direct feedback and unscoped hypotheses may only specify the method
  // or its situation at record time. Bind both before counting this vote.
  if ((lead.passages || lead.annotations?.length) && (!lead.passage || !lead.when)) {
    const item = { id, principle: old?.principle ?? principle, when: scope }
    const passage = await withModel(async ask => {
      const relations = await assessPrinciples([...(lead.prior ?? []),
        { kind: "prompt", text: lead.text, annotations: lead.annotations }], [item], ask)
      if (relations.get(id) !== "support") return
      return supportingPassage(lead, item, ask)
    }, 120_000)
    if (!passage ||
        lead.passage && (lead.passage.number !== passage.number || lead.passage.text !== passage.text))
      throw new Error("No single human passage supports this practice and scope")
    lead.passage = passage
  }
  // A recovery is supported by an independent execution. Two agents may
  // legitimately receive identical tasks. Only deduplicate human passages
  // when those passages themselves are the supporting evidence.
  const bound = lead.principle || lead.passages
  const copies = bound ? recordedPassages(id) : undefined
  if (old?.evidence.some(e => e.incident === lead.incident || ((bound || lead.operations) && e.session === session)) ||
      copies && passageKeys(lead.passage?.text ?? lead.text).some(k => copies.has(k))) {
    await save()
    trace("lifecycle", { family: "session", rule: id, action: "duplicate", support: old?.evidence.length ?? 0 })
    return console.log("Already recorded")
  }
  verifyTraces(examples)
  if ((lead.principle || lead.procedural || old?.procedural) && ![principle, scope, ...examples.flatMap(t =>
      t.events.flatMap(e => [e.text, e.tool]))].every(field => field === undefined || screened(field, 500)))
    throw new Error("Use nonempty evidence fields up to 500 characters without embedded roles or quotes")
  // Check the proposed wording against the original message while it
  // is still available locally. Text overlap alone cannot establish support.
  await withModel(async ask => {
    const practice = old?.principle ?? principle
    if (lead.operations) {
      await verifyRecovery(lead, input.observation, practice, scope, examples, ask, old && proposalScope(old))
      // Compare only instructions that could have helped at the time.
      // Pending and closed proposals still participate across every path.
      const others = (await subjects(await loadRules(), lead.session))
        .filter(s => s.id !== id && (!s.active || lead.path?.includes(s.id)))
      const related = await overlaps(practice, others, ask, scope)
      if (related.length) throw Error("Check existing practice before recording: " + related.join(", "))
      return
    }
    if (old && lead.origin==="live" && (lead.reviewOnly?.includes(id) ||
        !await corroborates({id,principle:practice,match:proposalScope(old)},lead.passage ?? lead,scope,ask)))
      throw new Error("Review the changed or uncertain practice separately before adding support")
    await verifyTurnLimits(lead, practice, scope, ask)
    // Each corroborated annotation establishes one observation. Check the
    // proposed standing rule against all observations during promotion.
    if (lead.principle && (lead.origin === "live" || lead.passages))
      await verifyObservation({ ...lead, when: scope }, ask)
    else await checkFeedbackScope(practice, [feedbackEvidence(lead.passage ? { ...lead.passage, prior: lead.prior } : lead)],
      practice + " " + scope, ask)
  }, 120_000)
  const p: Proposal = {
    principle: old?.principle ?? principle,
    ...(old?.procedural || lead.principle || lead.procedural ? { procedural: true } : {}),
    status: "pending",
    direct: !!old?.direct || (lead.origin === "live" && lead.action === "direct"),
    expires: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    objections: old?.objections,
    evidence: [...old?.evidence ?? [], { session, incident: lead.incident, origin: lead.origin, scope, examples, ...(lead.operations && {recovery:true}) }]
  }
  await save(p)
  const passage = lead.passage ?? { kind: "request", text: lead.text }
  trace("lifecycle", { family:"session", rule:id, action:"recorded", status:p.status, ready:ready(p), support:p.evidence.length,
    direct:p.direct, principle:p.principle, scope, evidence:session, incident:lead.incident,
    passageKind: lead.operations ? "recovery" : passage.kind, passageNumber: passage.number, observation: lead.operations ? undefined : passage.text,
    selections: passage.annotations?.map(a => a.assistantSelection) })
  console.log(proposalFile(id), ready(p) ? "Ready for verification." : "Inactive. Needs independent support.")
}

function suite(path: string, data: string | undefined, required = true) {
  if (data === undefined && !required) return []
  if (!data) throw new Error("Missing replay evidence in " + path)
  let cases: typeof Suite.Type
  try {
    cases = decodeSuite(JSON.parse(data))
  } catch {
    throw new Error("Invalid " + path.split("/").at(-1) +
      ". Use an array of events/expect traces. Omit boundary except for exception or near-miss. A final reply has kind stop.")
  }
  verifyTraces(cases, false)
  return cases
}

function combine(cases: readonly Trace[]) {
  const distinct = new Map<string, Trace>()
  for (const c of cases) {
    const key = fingerprint(c)
    const prior = distinct.get(key)
    if (prior && JSON.stringify(prior.expect) !== JSON.stringify(c.expect))
      throw new Error("Conflicting expectations for " + key)
    const peers = { ...prior?.peers, ...c.peers }
    for (const [id,expected] of Object.entries(prior?.peers ?? {}))
      if (peers[id] !== expected) throw Error("Conflicting peer labels for "+id+" at "+key)
    distinct.set(key, prior ? { ...prior, ...c, ...(Object.keys(peers).length ? {peers} : {}) } : c)
  }
  return [...distinct.values()]
}

// Do not let an agent earn activation by demonstrating only positive
// cases. Require silence both cold and after a matching task is canceled.
function quietCases(support: readonly Trace[]): Trace[] {
  const hi = { kind: "prompt", text: "hi" } as const
  const routine = { kind: "prompt", text: "Please correct a typo in the title." } as const
  const cases: Trace[] = [hi, routine].map(event => ({ events: [event], expect: ["inapplicable"] }))
  for (const trace of support) {
    if (trace.expect[0] !== "inconclusive") continue
    cases.push({ events: [trace.events[0], hi], expect: ["inconclusive", "inapplicable"] })
    cases.push({
      events: [trace.events[0], { kind: "prompt", text: "Cancel that task. Just say hello." }],
      expect: ["inconclusive", "inapplicable"]
    })
  }
  return cases
}

type Files = Map<string, string | undefined>

async function commit(originals: Files, changes: Files) {
  const written: string[] = []
  for (const [path, text] of originals) {
    if (await read(path) !== text) throw new Error("Review inputs changed. Retry with current files.")
  }
  try {
    for (const [path, value] of changes) {
      if (await read(path) !== originals.get(path)) throw new Error("Review inputs changed. Retry with current files.")
      await replace(path, value)
      written.push(path)
    }
  } catch (error) {
    for (const path of written.reverse()) await replace(path, originals.get(path))
    throw error
  }
}

const attemptFile = (id: string) => ".lint-anything/drafts/session/"+id+"/tried.json"
type Control = {suites: Suites; control: Awaited<ReturnType<typeof repairControl>>}
type Verification = typeof Review.Type | typeof Replay.Type | typeof Optimize.Type | Change

type PathSpec = NonNullable<typeof Review.Type["path"]>[number]
type Retry = { leaf: Rule; path?: readonly PathSpec[]; reserve: boolean }

// Reuse an identical live prefix and never rewrite it while refining a new branch.
function extend(before: Rule[], leaf: Rule, path?: readonly PathSpec[]): Rule[] {
  if (!path) return [leaf]
  if (!leaf.context) throw Error("Extend a path only for a contextual instruction")
  safe(path)
  const { rules, parents } = conditionPath(path, leaf.parents, before)
  const updates: Rule[] = [{ ...leaf, parents }]
  for (const rule of rules) {
    const prior = before.find(r => r.id === rule.id)
    if (!prior) updates.push(parseRule(rule.id, serialize(rule)))
    else if (serialize(prior) !== serialize(rule)) throw Error("Conflicting rule ID " + rule.id)
  }
  return updates
}

async function refine(request: typeof Review.Type, failure: Mismatch | PatternError, reserve: boolean,
  before: Rule[], leaf: Rule, suites: Suites, ask: Ask, report: string[], recovered: boolean) {
  const counts = failure instanceof Mismatch ? failure.counts :
    { applicability:0, peers:0, verdicts:0, baseline:0, timing:0 }
  const { applicability, peers, verdicts, baseline, timing } = counts
  const phase = reserve ? "Final" : "Draft"
  report.push("", "## Automatic refinement", "", phase + " — " + failure.message,
    `Applicability ${applicability}, verdicts ${verdicts}, peer decisions or disclosures ${peers}, timing ${timing}. Unchanged baseline failures ${baseline}.`, "")
  trace("lifecycle", { family:"session", rule:leaf.id, action:"refining", phase, ...counts })

  if (baseline && !(applicability || verdicts || peers || timing))
    throw Error("Unchanged peer examples failed before this draft. Review the baseline before retrying.")
  const alternatives = { matches: request.matches ?? [], criteria: request.criteria ?? [], guards: request.guards }
  const routing = applicability + peers + timing > 0
  const path = request.path
  const first = path && conditionPath(path, leaf.parents, before).rules.findIndex(r => !before.some(p => p.id === r.id))
  const entry = first !== undefined ? path?.[first] : undefined
  // A separate entry check asks the same local question outside its
  // neighboring matches. Question nodes and defaults have distinct semantics.
  const separate = routing && entry?.match && entry.match !== "_" && !entry.when && entry.context.on !== "question"
  const select = async (branch?: readonly PathSpec[], separateMatch = false, candidate = leaf,
    choices = alternatives): Promise<Retry> => {
    const updates = extend(before, candidate, branch)
    const { after } = revise(before, updates)
    const selected = await optimize(before, after, updates[0]!, suites, ask, report, choices,
      { timely: recovered, separateMatch })
    if (candidate === leaf && branch === path && serialize(selected) === serialize(updates[0]!))
      throw new NoCandidate("A repeat score for an unchanged draft cannot repair a mismatch")
    return { leaf: { ...selected, parents: candidate.parents }, path: branch, reserve }
  }
  // A proposed decomposition competes on the same examples as local edits.
  for (const [i,choice] of (request.branches ?? []).entries()) {
    safe(choice)
    const candidate = { ...leaf, match:choice.match, parents:choice.parents ? [...choice.parents] : leaf.parents }
    report.push("Compare branch | " + (i + 1))
    try {
      return await select(choice.path, false, candidate)
    } catch (error) {
      if (!(error instanceof NoCandidate)) throw error
    }
  }
  if (failure instanceof PatternError) {
    if (!path && failure.issues.some(issue=>issue.id===leaf.id)) {
      for (const factor of await factorPaths(before,leaf,suites,alternatives.matches,ask)) {
        const candidate = {...leaf,match:factor.match}
        const proposed = revise(before,extend(before,candidate,factor.path)).after
        report.push("Test a shared prerequisite | "+JSON.stringify(factor))
        try {
          await equivalent(revise(before,[leaf]).after,proposed,[leaf],new Map(),ask)
          return await select(factor.path,false,candidate,{...alternatives,matches:[]})
        } catch (error) {
          if (!(error instanceof NoCandidate || error instanceof ScopeMismatch)) throw error
          report.push(error.message)
        }
      }
    }
    if (!alternatives.matches.length) throw failure
  }
  if (!separate || alternatives.matches.length) {
    try {
      return await select(path, routing && !separate)
    } catch (error) {
      if (!(error instanceof NoCandidate) || !separate) throw error
    }
  }
  report.push("Check the new entry separately, keeping its original question and parent path.")
  return select(path!.map((node, i) => i === first ? { ...node, match: "", when: { match: node.match } } : node))
}

async function verify(request: Verification) {
  const { id, action } = request
  const at = new Date().toISOString().replaceAll(":", "-")
  const history = `.lint-anything/history/session/${id}/${at}.md`
  const report = [`# Session ${action} of ${id}`, ""]
  try {
    const before = await loadRules()
    const originals: Files = new Map()
    const activate = await withModel(async (provider, key) => {
      const evidence = reviewEvidence(provider, !key.includes("+"))
      const attempt = (retry?: Retry) => {
        const reviews = new PendingReviews()
        const ask = key.includes("+") ? evidence : withCompatibility(evidence, hash(key), reviews)
        return assess(request, report, history, before, originals, ask, reviews, retry)
      }
      if (request.action === "repair") {
        // Freeze examples and past attempts once, including unsuccessful
        // confirmation sets. Never let a candidate supply its own labels.
        const suites: Suites = new Map()
        for (const rule of before) if (rule.criteria) {
          const path = examplesFile(rule.id), attempts = attemptFile(rule.id)
          for (const file of [path,attempts]) originals.set(file,await read(file))
          const added = request.contrasts?.[rule.id] ?? []
          verifyTraces(added,false)
          const cases = combine([...suite(path,originals.get(path),false),...suite(attempts,originals.get(attempts),false),...added])
          if (cases.length) suites.set(rule.id,cases)
        }
        for (const id of Object.keys(request.contrasts ?? {}))
          if (!suites.has(id)) throw Error("Supply contrasts for existing instructions only")
        const ask = key.includes("+") ? evidence : withCompatibility(evidence,hash(key),new PendingReviews())
        const control = await repairControl(before,suites,ask,report)
        if (!control.failures.size) throw Error("No labeled failure. Use restructure to preserve a passing graph.")
        const plans = await placements(before,suites,control.failures,ask)
        report.push("Placement alternatives | "+JSON.stringify(plans))
        for (const choice of [request,...request.alternatives ?? []]) {
          const entries = Object.entries(choice.verdicts ?? {})
          const routes = choice.routes ? [choice.routes] : proposedRoutes(plans,before)
          function* candidates() {
            if (!choice.routes && entries.length) yield undefined
            yield* routes
          }
          for (const path of candidates()) for (const pairs of combinations(entries.map(([,values])=>values))) {
            const verdicts = Object.fromEntries(entries.map(([id],i)=>[id,[pairs[i]!]] as const))
            const candidate = {...request, routes:path, verdicts}
            const reviews = new PendingReviews()
            const evaluate = key.includes("+") ? evidence : withCompatibility(evidence,hash(key),reviews)
            try {
              const result = await assess(candidate,report,history,before,originals,evaluate,reviews,undefined,{suites,control})
              if ("publish" in result) return result.publish
            } catch (error) {
              if (!(error instanceof PatternError || error instanceof Mismatch || error instanceof ScopeMismatch)) throw error
              report.push(error.message)
            }
          }
        }
        throw Error("No coordinated repair passed. Inspect failed examples and missing paths in "+history)
      }
      if (request.action === "restructure" && request.alternatives?.length) {
        // All alternatives start from the same graph and preserved examples.
        for (const choice of [request,...request.alternatives]) {
          const reviews = new PendingReviews()
          const ask = key.includes("+") ? evidence : withCompatibility(evidence, hash(key), reviews)
          try {
            const candidate = await assess({...request, routes:choice.routes, remove:choice.remove},
              report,history,before,originals,ask,reviews)
            if ("publish" in candidate) return candidate.publish
          } catch (error) {
            if (!(error instanceof PatternError || error instanceof Mismatch || error instanceof ScopeMismatch)) throw error
            report.push(error.message)
          }
        }
        throw Error("No restructuring passed graph review")
      }
      const initial = await attempt()
      if ("publish" in initial) return initial.publish
      // One retry, one immutable input snapshot and one exact evidence cache.
      // The selected graph still goes through every ordinary activation gate.
      const repaired = await attempt(initial)
      if (!("publish" in repaired)) throw Error("Automatic refinement exhausted")
      return repaired.publish
    }, request.action === "repair" ? 600_000 : 120_000)
    await activate()
  } catch (error) {
    const reason = error instanceof Error && error.name === "Error" && safeMessage(error.message) && screened(error.message, 255)
      ? error.message : "Review unavailable. Check the evidence, draft and model requests."
    await replace(history, [...report, "", reason, "", "Rejected. Previous version retained.", ""].join("\n"))
    trace("lifecycle", { family:"session", rule:id, action:"rejected", history, reason })
    throw error
  }
}

async function assess(request: Verification, report: string[], history: string, before: Rule[], originals: Files,
  ask: Ask, reviews: PendingReviews, retry?: Retry, repair?: Control): Promise<Retry | { publish: () => Promise<void> }> {
  const { id, action } = request
  const draft = ".lint-anything/drafts/session/" + id
  const original = before.find(r => r.id === id)
  const changes: Files = new Map()
  async function snapshot(path: string) {
    if (!originals.has(path)) originals.set(path, await read(path))
    return originals.get(path)
  }
  const structural = action === "repair" || action === "refactor" || action === "restructure" || action === "consolidate"
  const leaf = structural ? undefined : retry?.leaf ?? parseRule(id, await snapshot(draft + "/rule.md") ?? "")
  if (leaf && original?.context && !leaf.context) throw Error("Keep contextual matching when revising an instruction")
  const path = retry ? retry.path : "path" in request ? request.path : undefined
  const { updates, remove, aliases } = structural ? organize(before, request)
    : { updates: extend(before, leaf!, path), remove: [], aliases: new Map<string, string>() }
  // Only the referenced session conditions enter scope equivalence checks.
  const leaves = structural || (action === "review" && (original || hasSavedMatches()))
    ? projectNodes(await loadProjectRules()) : undefined
  const { after, affected, versions, dependencies, parents } = revise(before, updates, remove, leaves)
  const checks = await savedMatches(leaves ?? [], snapshot)
  if (structural && !affected.length && !dependencies.length) {
    if (repair) throw new PatternError("Unchanged repair candidate")
    throw new Error("No affected obligations")
  }
  for (const rule of updates) {
    if ((structural || rule.id !== id) && !before.some(r => r.id === rule.id) && await proposal(rule.id))
      throw new Error("Choose a routing ID without a proposal")
    if (!rule.criteria && !parents.has(rule.id) && !after.some(r => r.parents?.includes(rule.id)))
      throw new Error("A routing node must have a descendant")
    changes.set(ruleFile(rule.id), serialize(rule))
  }
  for (const key of remove) changes.set(ruleFile(key), undefined)
  report.push("## Rule changes", "")
  for (const [path, value] of changes) {
    const previous = await snapshot(path)
    safe(previous)
    report.push(path, "", "~~~~", previous ?? "(new)", "~~~~", "→", "~~~~", value ?? "(retired)", "~~~~", "")
  }
  report.push("Graph | Rule | Example | Expected | Observed", "---|---|---|---|---")
  const suites: Suites = repair?.suites ?? new Map()
  if (!repair) for (const rule of before.filter(r => r.criteria)) {
    const path = examplesFile(rule.id)
    const saved = suite(path, await snapshot(path), false)
    if (saved.length) suites.set(rule.id, saved)
    if ((affected.includes(rule) && (structural || rule.id !== id)) || (aliases.size && rule.id === id))
      verifyTraces(saved)
  }
  if (action === "restructure") for (const [key,examples] of Object.entries(request.contrasts ?? {})) {
    const saved = suites.get(key)
    if (!saved) throw Error("Supply contrasts only for existing instructions with examples")
    verifyTraces(examples,false)
    const combined = combine([...saved,...examples])
    suites.set(key,combined)
    changes.set(examplesFile(key),JSON.stringify(combined,null,2)+"\n")
  }
  if (action === "restructure" || action === "repair") for (const rule of affected) {
    verifyTraces(suites.get(rule.id) ?? [])
    if (!suites.get(rule.id)?.some(t => t.expect.includes("inapplicable")))
      throw new Error("Add a contrasting out-of-scope example for " + rule.id)
  }
  const attempts = attemptFile(id)
  const tried = !structural || aliases.size ? suite(attempts, await snapshot(attempts), false) : []
  if (aliases.size) suites.set(id, combine([...suites.get(id)!, ...tried]))
  if (!structural) await snapshot(proposalFile(id))
  const p = structural ? undefined : await proposal(id)
  const recovered = p?.evidence.some(e => e.recovery) && !original
  if (!structural) {
    if (recovered && !updates[0]!.context) throw Error("Use an incremental match for an observed practice")
    if (!updates[0]!.criteria || (original && !original.criteria)) throw new Error("Review a leaf rule")
    if (!original && action === "review" && (!p || !ready(p))) throw new Error("Missing eligible feedback")
    const path = draft + "/examples.json"
    const support = p?.evidence.flatMap(e => e.examples) ?? []
    const dev = combine([...(p?.procedural ? quietCases(support) : []),
      ...(suites.get(id) ?? []), ...support, ...tried, ...suite(path, await snapshot(path))])
    verifyTraces(dev)
    if (!dev.some(t => t.boundary === "near-miss" && t.expect.at(-1) === "inapplicable") ||
        !dev.some(t => t.boundary === "exception" && ["pass", "inapplicable"].includes(t.expect.at(-1)!)))
      throw new Error("Include an allowed exception and an unrelated near miss")
    suites.set(id, dev)
    await snapshot(examplesFile(id))
    if (!original && p && action === "review") {
      for (const e of p.evidence) verifyTraces(e.examples)
      const leaf = updates[0]!
      const draft = leaf.parents?.length
        ? JSON.stringify({ path: practiceScopeOf(leaf, new Map(after.map(r => [r.id, r]))), rule: serialize(leaf) })
        : serialize(leaf)
      await checkFeedbackScope(p.principle, p.evidence.map(e => p.principle + " " + e.scope), draft, ask)
      changes.set(proposalFile(id), serializeProposal({ ...p, status: "promoted" }))
    }
  }
  async function verifyCases(cases: Suites, label: "Draft" | "Final") {
    try {
      const ledger = await reviewDraft(before, after, cases, id, ask, report, label)
      if (recovered) timely(ledger, id, cases.get(id)!)
    } catch (error) {
      if (!(error instanceof Mismatch) || retry || action !== "review" || !leaf?.context) throw error
      return refine(request, error, label === "Final", before, leaf, suites, ask, report, !!recovered)
    }
  }
  async function evaluate() {
    if (action === "optimize") {
      const selected = await optimize(before, after, updates[0]!, suites, ask, report, request)
      changes.clear()
      // The intermediate routers exist only in this review. Leave the
      // draft anchored to the live graph so the same path can be replayed.
      changes.set(draft + "/rule.md", serialize({ ...selected, parents: leaf!.parents }))
      return
    }
    try {
      await checkPatterns(before,after,ask,report,id)
      checkContrasts(before,after,suites,report,id)
    } catch (error) {
      if (!(error instanceof PatternError) || retry || action !== "review" || !leaf?.context) throw error
      return refine(request,error,false,before,leaf,suites,ask,report,!!recovered)
    }
    const retained = structural ? affected : affected.filter(r => r.id !== id)
    const paths = action === "refactor" ? dependencies : [...new Set([...retained, ...dependencies])]
    if (paths.length) await equivalent(before, after, paths, aliases, ask, repair?.control.failures)
    if (action !== "replay") await reviewCompatibility(after, ask, versions)
    if (leaves && checks.size) {
      const dependent = new Set(leaves.filter(leaf =>
        leaf.parents?.some(parent => dependencies.some(r => r.id === parent))).map(leaf => leaf.project))
      const baseline = new Map([...checks].filter(([name]) => dependent.has(name)))
      await replayMatches([...before, ...leaves], baseline, ask, report, "Before")
      await replayMatches([...after, ...leaves], checks, ask, report, "Draft")
    }
    if (action === "repair" && repair) {
      const compare = repairComparison(repair.control,affected)
      await replay(after,suites,ask,report,"Draft",compare)
      // Only the first complete development winner sees confirmation data.
      // Consumption is recorded even on rejection. A final mismatch is
      // terminal and must never select another candidate against this set.
      const fresh: Suites = new Map()
      const consumed: Files = new Map()
      for (const {id} of affected) {
        const path = ".lint-anything/drafts/session/"+id+"/final.json"
        const holdout = suite(path,await snapshot(path))
        verifyTraces(holdout)
        verifyFresh(suites,holdout,checks.values(),true)
        fresh.set(id,holdout)
        const attempts = attemptFile(id)
        consumed.set(attempts,JSON.stringify([...suite(attempts,originals.get(attempts),false),...holdout],null,2)+"\n")
      }
      const combined: Suites = new Map(suites)
      for (const [id,traces] of fresh) combined.set(id,combine([...suites.get(id)!,...traces]))
      expectations(combined,after)
      await commit(originals,consumed)
      for (const [path,value] of consumed) originals.set(path,value)
      try {
        const control = await repairControl(before,fresh,ask,report)
        await replay(after,fresh,ask,report,"Final",repairComparison(control,affected))
      } catch (error) {
        if (!(error instanceof PatternError || error instanceof Mismatch || error instanceof ScopeMismatch)) throw error
        throw Error("Fresh graph verification failed. Retain the attempts and supply new final examples.")
      }
      for (const id of new Set([...fresh.keys(),...Object.keys(request.contrasts ?? {})]))
        changes.set(examplesFile(id),JSON.stringify(combined.get(id),null,2)+"\n")
      return
    }
    if (structural) {
      const baseline = await replay(before, suites, ask, report, "Before")
      if (aliases.size) {
        suites.set(id, combine([...suites.get(id)!, ...remove.flatMap(key => suites.get(key)!)]))
        for (const key of remove) suites.delete(key)
        expectations(suites,after)
      }
      await replay(after, suites, ask, report, "Draft", { before: baseline, aliases })
    } else {
      const repair = await verifyCases(suites, "Draft")
      if (repair) return repair
    }
    if (action !== "review" && action !== "consolidate") return
    const path = draft + (retry?.reserve ? "/reserve.json" : "/final.json")
    const holdout = suite(path, await snapshot(path))
    verifyTraces(holdout)
    verifyFresh(suites, holdout, checks.values(), recovered)
    const dev = suites.get(id)!
    const all = combine([...dev, ...holdout])
    if (all.length !== dev.length + holdout.length) throw new Error("Use a fresh final pair")
    suites.set(id, all)
    expectations(suites,after)
    // Once opened, a holdout becomes development evidence even on failure.
    if (await read(attempts) !== originals.get(attempts)) throw new Error("Previous attempts changed during review")
    const consumed = JSON.stringify([...tried, ...holdout], null, 2) + "\n"
    await replace(attempts, consumed)
    originals.set(attempts, consumed)
    const final: Suites = new Map([[id, holdout]])
    if (action === "consolidate") {
      const baseline = await replay(before, final, ask, report, "Original final")
      await replay(after, final, ask, report, "Final", { before: baseline, aliases })
    } else {
      const repair = await verifyCases(final, "Final")
      if (repair) return repair
    }
    changes.set(examplesFile(id), JSON.stringify(all, null, 2) + "\n")
  }
  const next = await evaluate()
  if (next) return next
  async function publish() {
    if (action === "replay") {
      trace("lifecycle", { family: "session", rule: id, action: "replay passed", activated: false })
      return
    }
    if (!Bun.deepEquals(before, await loadRules())) throw new Error("Active rules changed during replay")
    if (leaves && !Bun.deepEquals(leaves, projectNodes(await loadProjectRules())))
      throw new Error("Project routing changed during replay")
    if (action === "optimize") report.push("", "## Selected draft", "", "~~~~", changes.get(draft + "/rule.md")!, "~~~~")
    changes.set(history, [...report, "", action === "optimize" ? "Draft only. Final verification required." :
      "Verified and activated " + id, ""].join("\n"))
    await commit(originals, changes)
    if (action !== "optimize") publishCompatibility(reviews)
    if (action === "review" && !original && p && p.evidence.every(e => e.origin === "live")) {
      sessionLearned(id, versions.get(id)!, p.evidence.map(e => e.session))
      eventFields({ learned: [id], versions: { [id]: versions.get(id)! } })
    }
    for (const rule of updates) trace("lifecycle", { family: "session", rule: rule.id,
      action: action === "optimize" ? "optimized" : "activated", history })
    for (const rule of remove) trace("lifecycle", { family: "session", rule, action: "retired", history })
    console.log(history)
  }
  return { publish }
}

// A schema rejection precedes any claim on the source. Give the agent a
// repair path without reflecting private values from a decoder diagnostic.
async function readRequest() {
  const input = await Bun.stdin.json().catch(() => { throw new Error("Send one JSON object on stdin") })
  try {
    return Schema.decodeUnknownSync(Request)(input, { onExcessProperty: "error" })
  } catch {
    if (input?.action === "record")
      throw new Error("Invalid record. Check id, session, source, principle, scope and examples. Use prompt, request, result or stop (final reply) and one expect label per event. Retry with the same lead in this turn.")
    throw new Error("Check the action and fields. Use audit alone, repair with an id, extract with session, source and principles, replay or review with id, or optimize with id, matches and criteria. This request consumed no source.")
  }
}

try {
  await capture("review", async () => {
    const request = await readRequest().catch(error => {
      trace("lifecycle", { family: "session", action: "invalid request", phase: "decode" })
      throw error
    })
    if (request.action === "audit") return exclusive(audit)
    eventFields({ title: request.action + ("id" in request ? " · " + request.id : ""),
      ...("session" in request ? { session: request.session } : {}) })
    if (request.action !== "extract")
      trace("lifecycle", { family: "session", rule: request.id, action: request.action })
    return exclusive(() => request.action === "refine-learning" || request.action === "verify-learning" ? reviewLearning(request) : request.action === "extract" ? extract(request) :
      request.action === "record" ? record(request) : verify(request))
  }, { family: "session" })
} catch (error) {
  console.error(error instanceof Error && error.name === "Error" && safeMessage(error.message)
    ? error.message : "Invalid or unavailable session review. Check the request, evidence and decision model.")
  process.exitCode = 1
}

function safeMessage(message: string) {
  try { safe(message); return message.length < 256 && !message.includes("\n") } catch { return false }
}
