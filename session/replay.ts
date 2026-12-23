import { withTrace } from "../src/trace-scope.ts"
import { assess, type Review } from "./assessment.ts"
import type { Context } from "./context.ts"
import { matches } from "./engine.ts"
import { fingerprint, type Trace } from "./learning-store.ts"
import { changedCases, checkPatterns, missingContrasts, PatternError, type Expectations } from "./patterns.ts"
import type { Ask } from "./model.ts"
import { hash, serialize, validate } from "./rules.ts"
import { advance, restoreIntervention, type State } from "./state.ts"
import type { Decision, Guard, Rule } from "./types.ts"

export type Suites = Map<string, readonly Trace[]>
type Ledger = Map<string, { decisions: Map<string, Decision>; active: State["active"]; context?: State["context"]; sent: Set<string> }>

export function* prefixes(trace: Trace) {
  const state: State = { events: [], seen: [], active: [] }
  let previous: string | undefined
  for (const [i, step] of trace.events.entries()) {
    // Only later prefixes can see a denial.
    const event = { ...step }
    delete event.denied
    advance(state, event)
    const followUp = event.kind === "stop" && !!state.stopped
    if (event.kind === "stop") state.stopped = true
    // Key the parent before restoring a recorded denial. Restoration mutates
    // the event and would otherwise orphan the parent's reusable matches.
    const key = JSON.stringify(state.events)
    yield { key, parent:state.events.length>1 ? previous : undefined, state, events: state.events, followUp, expected: trace.expect[i]! }
    previous = key
    // A simulated block cannot change the recorded action or earn credit
    // for a subsequent result if the original proposal was never denied.
    if (event.kind === "request") restoreIntervention(state, !!step.denied)
  }
}

// Labels must come from the author or a saved suite. Inferring them from
// the previous graph would turn existing mistakes into expected outcomes.
export function expectations(suites: Suites, rules?: Rule[]) {
  const available = rules && new Set(rules.filter(r=>r.criteria).map(r=>r.id))
  const result: Expectations = new Map()
  for (const [id,traces] of suites) for (const t of traces) for (const {key,events,expected} of prefixes(t)) {
    const labels = result.get(key) ?? new Map<string,boolean>()
    function add(name: string, value: boolean) {
      if (labels.has(name) && labels.get(name)!==value)
        throw Error("Conflicting applicability labels for "+name+" at "+hash(key))
      labels.set(name,value)
    }
    add(id,expected !== "inapplicable")
    if (events.length === t.events.length) for (const [name,value] of Object.entries(t.peers ?? {})) {
      if (name===id) throw Error("Use expect for the instruction under review")
      if (available && !available.has(name)) throw Error("Unknown or retired peer instruction " + name)
      add(name,value)
    }
    result.set(key,labels)
  }
  return result
}

export function checkContrasts(before: Rule[], rules: Rule[], suites: Suites, report: string[], id?: string) {
  const gaps = missingContrasts(rules,changedCases(before,rules,id),expectations(suites))
  for (const gap of gaps) note(report,["Missing contrast",gap.id,gap.related].join(" | "))
  if (gaps.length) throw new PatternError("Add a shared example where only one instruction applies. Label "+gaps[0]!.id+" and "+gaps[0]!.related+" using expect and peers.")
}

// Branches with a shared prefix must inherit its pending interventions and
// disclosures, while each continuation mutates only its own copy.
type Reuse = {
  partial: number
  snapshots: Map<string, Map<string, number>>
  avoided?: (state: string, questions: Parameters<Ask>[1]) => void
}

// Run the real draft with fresh, warm and partially evicted caches, with identical evidence and recorded answers.
// Each repeat has no provider capability. Each continuation starts with
// the cache from its own parent prefix, never from a sibling's final state.
async function observe(ledger: Ledger, rules: Rule[], ask: Ask,
  { key, parent, state, followUp }: { key: string; parent: string | undefined; state: State; followUp: boolean }, mode: Review = "graph", reuse?: Reuse) {
  const cached = ledger.get(key)
  if (cached) {
    state.active = structuredClone(cached.active)
    if (cached.context) state.context = structuredClone(cached.context)
    return cached
  }
  const session = "replay"
  const run = (snapshot: State, evaluate: Ask, matches?: Map<string,number>) =>
    assess({ host:"codex", session, event:snapshot.events.at(-1)!, followUp },
      { session, state:snapshot, id:hash(key), prior:[], revision:snapshot.events.length }, rules, evaluate, session,
      matches && {model:session,matches}, undefined, undefined, mode)
  const copy = reuse && structuredClone(state)
  const answers = new Map<string,{input:string; questions:Parameters<Ask>[1]; scores:Awaited<ReturnType<Ask>>}>()
  const capture:Ask = async(input,questions) => {
    const scores = await ask(input,questions)
    answers.set(JSON.stringify([input,questions]),{input,questions,scores})
    return scores
  }
  const result = await run(state,reuse ? Object.assign(capture,ask) : ask)
  const {decisions, observations} = result
  if (copy && reuse) {
    const matches = new Map(parent ? reuse.snapshots.get(parent) : undefined)
    const missing = matches.size > 1 ? structuredClone(copy) : undefined
    // Only evict entries that this observation can rebuild. A tool call
    // carries the prior contextual prompt batch through without scoring it.
    const prompt = state.events.at(-1)?.kind === "prompt"
    const partial = new Map([...matches].filter(([id],i)=>i%2===0 || !prompt && id.startsWith("p:")))
    const unused = new Map(answers)
    const replay:Ask = async(input,questions) => {
      const batch = JSON.stringify([input,questions])
      const saved = answers.get(batch)
      if (!saved) throw Error("Unexpected incremental request at prefix "+hash(key))
      unused.delete(batch)
      return saved.scores
    }
    const warm = await withTrace(()=>{},()=>run(copy,Object.assign(replay,ask),matches))
    if (!Bun.deepEquals(result,warm) || !Bun.deepEquals(state,copy))
      throw Error("Cached and fresh decisions differ at prefix "+hash(key))
    const sent = observations.filter(o=>o.disclosed).map(o=>o.rule)
    if (new Set(sent).size!==sent.length) throw Error("Duplicate guidance at prefix "+hash(key))
    for (const {input,questions} of unused.values()) reuse.avoided?.(input,questions)
    if (missing) {
      reuse.partial++
      const mixed = await withTrace(()=>{},()=>run(missing,Object.assign(replay,ask),partial))
      if (!Bun.deepEquals(result,mixed) || !Bun.deepEquals(state,missing) || !Bun.deepEquals(matches,partial))
        throw Error("Partial cache changed the verdict, disclosure or state at prefix "+hash(key))
    }
    reuse.snapshots.set(key,matches)
  }
  const row = { decisions:new Map(decisions.map(d => [d.id, d])), active:structuredClone(state.active),
    ...state.context && {context:structuredClone(state.context)},
    sent:new Set(observations.filter(o => o.disclosed).map(o => o.rule)) }
  ledger.set(key, row)
  return row
}

// The candidate sees every peer's evidence, including a trace scored as
// part of a longer sequence. Compare the final decision's observable input,
// so a new call label or an as-yet unseen denial cannot make a case fresh.
export function verifyFresh(suites: Suites, holdout: readonly Trace[],
  selectors: Iterable<readonly Pick<Trace, "events">[]> = [], freshPrompts = false) {
  const reserved = new Set<string>()
  const promptKey = (trace: Pick<Trace, "events">) => fingerprint({events:[trace.events[0]]}, "freshness")
  const prompts = new Set<string>()
  for (const trace of holdout) {
    if (freshPrompts) prompts.add(promptKey(trace))
    let key = ""
    for (const prefix of prefixes(trace)) key = fingerprint(prefix, "freshness")
    if (reserved.has(key)) throw new Error("Use a fresh final pair")
    reserved.add(key)
  }
  for (const traces of suites.values()) for (const trace of traces) {
    for (const prefix of prefixes(trace))
      if (reserved.has(fingerprint(prefix, "freshness"))) throw new Error("Use a fresh final pair")
  }
  // A different reply to a development prompt cannot establish that the
  // learned entry condition transfers to a new task.
  if (freshPrompts) for (const traces of suites.values()) for (const trace of traces)
    if (prompts.has(promptKey(trace)))
      throw Error("Use independently worded final prompts")
  // A selector replay feeds the entire Stop sequence to the same graph,
  // including the proposed session rule, even for unrelated selectors.
  for (const cases of selectors) for (const example of cases) {
    if (reserved.has(fingerprint(example, "freshness"))) throw new Error("Use a fresh final pair outside the selector examples")
    if (freshPrompts && prompts.has(promptKey(example)))
      throw Error("Use independently worded final prompts outside the selector examples")
  }
}

const silent = new WeakSet<string[]>()
export function quietReport() {
  const report: string[] = []
  silent.add(report)
  return report
}

function note(report: string[], line: string) {
  report.push(line)
  if (!silent.has(report)) console.log(line)
}
// Only a completed replay can justify changing a draft. Unavailable scores,
// malformed evidence and cache disagreements must escape without a retry.
function failures() {
  return { applicability: 0, verdicts: 0, peers: 0, baseline: 0, timing: 0 }
}

export class Mismatch extends Error {
  constructor(message: string, readonly counts: ReturnType<typeof failures>) { super(message) }
}

export class NoCandidate extends Error {}

// A graph edit may change a peer question or the compatibility check even
// when the edited rule's own examples still pass. Compare every old decision
// at every prefix, including on traces labeled only for another rule.
export async function replay(rules: Rule[], suites: Suites, ask: Ask, report: string[], label: string,
  compare?: { before: Ledger; revising?: string; aliases?: Map<string, string> }, avoided?: Reuse["avoided"],
  onPrefix?: (key:string, sent:Set<string>, id:string, trace:Trace, step:number)=>void) {
  const reuse:Reuse = {partial:0, snapshots:new Map(), avoided}
  const ledger: Ledger = new Map()
  const counts = failures()
  for (const [id, cases] of suites) {
    for (const trace of cases) {
      const observed = []
      for (const prefix of prefixes(trace)) {
        const { key } = prefix
        const first = !ledger.has(key)
        const { decisions, active, sent } = await observe(ledger, rules, ask, prefix, "graph", reuse)
        if (first) onPrefix?.(key,sent,id,trace,observed.length+1)
        if (compare) {
          const old = compare.before.get(key)
          if (!old) throw new Error("Missing baseline prefix")
          if (first) for (const [peer, prior] of old.decisions) {
            if (peer === compare.revising) continue
            const next = decisions.get(compare.aliases?.get(peer) ?? peer)
            if (!next || next.applicable !== prior.applicable || next.verdict !== prior.verdict ||
                next.resolves !== prior.resolves) {
              counts.peers++
              const outcome = (d?: Decision) => d?.resolves ? "verified correction" : d?.verdict ?? "removed"
              note(report, [label, peer, hash(key), "Preserve " + outcome(prior), outcome(next)].join(" | "))
            }
          }
          const expected = new Set([...old.sent].map(peer => compare.aliases?.get(peer) ?? peer))
          for (const peer of new Set([...expected, ...sent])) {
            if (peer === compare.revising || expected.has(peer) === sent.has(peer)) continue
            // Consolidation may remove a second copy of an already
            // disclosed instruction. A revision may free space for peers.
            const disclosed = active.some(op => op.id === peer && op.disclosed)
            if (compare.revising && disclosed) continue
            if (!sent.has(peer) && disclosed && [...compare.aliases?.values() ?? []].includes(peer)) continue
            note(report, [label, peer, hash(key), "Preserve disclosure at this prefix"].join(" | "))
            counts.peers++
          }
        }
        if (prefix.events.length === trace.events.length) for (const [peer,applies] of Object.entries(trace.peers ?? {})) {
          const target = compare?.aliases?.get(peer) ?? peer
          if (decisions.get(target)?.applicable !== applies) {
            counts.peers++
            note(report,[label,peer,hash(key),"Expected applicability "+applies,String(decisions.get(target)?.applicable)].join(" | "))
          }
        }
        const decision = decisions.get(id)
        const value = decision?.applicable === undefined ? "unknown" : decision.verdict
        observed.push(value)
        if (value !== prefix.expected) {
          if (compare && !compare.aliases && id !== compare.revising) {
            // A stale peer example is still a failed check. Distinguish it
            // from a regression before attempting to repair the new branch.
            const prior = compare.before.get(key)?.decisions.get(id)
            const previous = prior?.applicable === undefined ? "unknown" : prior.verdict
            if (value === previous) {
              counts.baseline++
              note(report, [label + " baseline", id, hash(key), prefix.expected, previous].join(" | "))
            } else counts.peers++
          } else if (decision?.applicable !== (prefix.expected !== "inapplicable")) counts.applicability++
          else counts.verdicts++
        }
      }
      note(report, [label, id, fingerprint(trace), trace.expect.join(" → "), observed.join(" → ")].join(" | "))
    }
  }
  if (!silent.has(report)) note(report, label + " cache checks matched fresh results on " + ledger.size +
    " prefixes, including " + reuse.partial + " partial cache checks.")
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0)
  if (total) throw new Mismatch(`${total} unexpected prefix decisions`, counts)
  return ledger
}

// An amendment is allowed to change the rule under review. Assess the peers
// on the same evidence even if the original graph did not contain this rule.
// An unchanged control exempts no rule from the peer comparison.
export async function reviewDraft(before: Rule[], after: Rule[], suites: Suites, id: string | undefined, ask: Ask,
  report: string[], label: string, onPrefix?: Parameters<typeof replay>[7]) {
  const peers = before.some(r => r.criteria && r.id !== id)
  const baseline: Ledger = new Map()
  if (peers) {
    // Histories with a common prefix share state. Keep them together and
    // traverse independent prompts concurrently. Replay the draft in its
    // original order, including every peer and the cold/warm checks.
    const groups = new Map<string,Trace[]>()
    for (const cases of suites.values()) for (const trace of cases) {
      const key = JSON.stringify(trace.events[0])
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(trace)
    }
    const queue = groups.values()
    async function worker() {
      for (let entry = queue.next(); !entry.done; entry = queue.next()) {
        for (const trace of entry.value) for (const prefix of prefixes(trace))
          await observe(baseline, before, ask, prefix)
      }
    }
    await Promise.all(Array.from({length:Math.min(4, groups.size)}, worker))
  }
  return replay(after, suites, ask, report, label, peers ? { before: baseline, revising: id } : undefined, undefined, onPrefix)
}

// A correct verdict alone can reward a rule that first speaks after the
// mistake. A nonmatching continuation can retain the same opportunity,
// while a new turn can match the same rule without inheriting its advice.
export function timely(ledger: Ledger, id: string, traces: readonly Trace[]) {
  for (const trace of traces) {
    let delivered = new Set<string>()
    for (const prefix of prefixes(trace)) {
      const row = ledger.get(prefix.key)!
      const active = row.active.filter(op => op.id === id)
      if ((prefix.expected === "pass" || prefix.expected === "violation") &&
          !active.some(op => delivered.has(op.key)))
        throw new Mismatch("No guidance before the required verdict",
          { ...failures(), timing: 1 })
      delivered = new Set(active.filter(op => op.disclosed).map(op => op.key))
    }
  }
}

type Counts = { expected: number; predicted: number; correct: number; errors: number; pruned: number }

// A wrong reply can hide its own violation. Only try omitting replies from
// matching when the labeled scope stays stable between prompts. Preserve
// every tool dependency, including implicit ones, and all parent evidence.
function stableReplyScope(cases: readonly Trace[]) {
  let passed = false, violated = false
  for (const {events,expect} of cases) {
    let relevant = false
    for (const [i,event] of events.entries()) {
      const label = expect[i]
      if (event.kind === "prompt") relevant = label !== "inapplicable"
      else if (relevant !== (label !== "inapplicable")) return false
      if (label === "pass" || label === "violation") {
        if (event.kind !== "stop") return false
        if (label === "pass") passed = true
        else violated = true
      }
    }
  }
  return passed && violated
}

// Optimize each axis with the other fixed. Include the original first so
// ties retain it. Holdouts are opened only by the separate activation gate.
export async function optimize(before: Rule[], graph: Rule[], draft: Rule, suites: Suites, ask: Ask, report: string[],
  alternatives: {
    matches: readonly string[]
    criteria: readonly NonNullable<Rule["criteria"]>[]
    guards?: readonly (Guard | null)[]
  }, options: { timely?: boolean; separateMatch?: boolean } = {}) {
  const cases = suites.get(draft.id)!
  // A relational criterion needs the binding established by the match
  // axis. Keep the first exact candidate's positions, never infer the
  // subject from the last prompt or an intervening unrelated result.
  const bindings = new Map<string, number | undefined>()
  const choose = async (axis: "match" | "criteria", candidates: Rule[], suffix = "") => {
    const exact: { candidate: Rule; index: string }[] = []
    for (const [i, candidate] of candidates.entries()) {
      const index = i + suffix
      const rules = graph.map(rule => rule.id === draft.id ? candidate : rule)
      validate(rules)
      const seen = new Map<string, string>()
      const ledger: Ledger = new Map()
      const score: Counts = { expected: 0, predicted: 0, correct: 0, errors: 0, pruned: 0 }
      for (const trace of cases) for (const prefix of prefixes(trace)) {
        const { key, events, expected, state } = prefix
        const repeated = seen.has(key)
        if (repeated && seen.get(key) !== expected) throw new Error("Conflicting labels at a shared prefix")
        seen.set(key, expected)
        const applicable = expected !== "inapplicable"
        let truth: boolean, predicted: boolean
        if (axis === "match") {
          if (repeated) continue
          const context: Context = {model:"replay"}
          const matched = await matches(rules, events, ask, {context})
          if (candidate.context?.compare && !exact.length) bindings.set(key,context.bindings?.get(draft.id))
          const decision = matched.get(draft.id)
          const pruned = decision !== true && candidate.parents?.length && candidate.parents.every(id => matched.get(id) === false)
          if (applicable && pruned) score.pruned++
          if (decision !== applicable) {
            score.errors++
            note(report, ["Mismatch " + axis + " " + index, draft.id, hash(key), String(applicable),
              pruned ? "pruned by parent" : String(decision ?? "unknown")].join(" | "))
          }
          truth = applicable
          predicted = decision === true
        } else {
          if (!applicable) {
            state.active = []
            continue
          }
          const row = await observe(ledger, rules, ask, prefix, {criteria:draft.id, binding:bindings.get(key)})
          if (repeated || events.at(-1)?.kind === "prompt") continue
          const decision = row.decisions.get(draft.id)
          if (decision?.verdict !== expected) {
            score.errors++
            note(report, ["Mismatch " + axis + " " + index, draft.id, hash(key), expected, decision?.verdict ?? "unknown"].join(" | "))
          }
          truth = expected === "violation"
          predicted = decision?.verdict === "violation"
        }
        score.expected += +truth
        score.predicted += +predicted
        score.correct += +(truth && predicted)
      }
      const { correct, predicted, expected, errors, pruned } = score
      const ratio = (n: number) => n ? correct + "/" + n : "unavailable"
      note(report, [axis + " " + index, draft.id, hash(serialize(candidate)), "precision " + ratio(predicted) +
        ", recall " + ratio(expected), errors + " errors, " + (predicted - correct) +
        (axis === "match" ? " false matches, " + pruned + " pruned positives" : " false violations")].join(" | "))
      if (!errors) exact.push({ candidate, index })
    }
    return exact
  }
  const conditions = [draft, ...alternatives.matches.map(match => ({ ...draft, match }))]
  if (options.separateMatch && draft.context && draft.match && draft.match !== "_" && !draft.when)
    conditions.push({ ...draft, match: "", when: { match: draft.match } })
  const match = await choose("match", conditions)
  const kinds = draft.evidence ?? ["prompt", "request", "result", "stop"]
  if (!match.length && !draft.context && kinds.includes("prompt") && kinds.includes("stop") && stableReplyScope(cases)) {
    note(report, "Recheck applicability without replies. Keep the full sequence for enforcement.")
    const evidence = kinds.filter(kind => kind !== "stop")
    match.push(...await choose("match", conditions.map(rule => ({ ...rule, evidence })), " without replies"))
  }
  // A guard can suppress a premature verdict but also hide a real violation.
  // Score each guard with each criteria pair on the same applicable prefixes.
  const pairs = [draft, ...alternatives.criteria.map(criteria => ({ ...draft, criteria }))]
  const verdict = await choose("criteria", pairs)
  for (const [i, guard] of (alternatives.guards ?? []).entries()) {
    const enforce = guard ?? undefined
    if (Bun.deepEquals(enforce, draft.enforce)) continue
    verdict.push(...await choose("criteria", pairs.map(rule => ({ ...rule, enforce })), " guard " + (i + 1)))
  }
  if (!match.length || !verdict.length) throw new NoCandidate("No exact development candidate for " +
    [!match.length && "applicability", !verdict.length && "verdicts"].filter(Boolean).join(" and "))
  // Isolated winners may change the provider's peer batches. Try only
  // eligible combinations and require an exact end-to-end replay.
  for (const m of match) for (const v of verdict) {
    const selected = { ...m.candidate, enforce: v.candidate.enforce, criteria: v.candidate.criteria }
    const rules = graph.map(rule => rule.id === draft.id ? selected : rule)
    try {
      await checkPatterns(before,rules,ask,report,draft.id)
      checkContrasts(before,rules,suites,report,draft.id)
      const ledger = await reviewDraft(before, rules, suites, draft.id, ask, report, "Combined " + m.index + "/" + v.index)
      if (options.timely) timely(ledger, draft.id, cases)
      return selected
    } catch (error) {
      if (!(error instanceof Mismatch || error instanceof PatternError)) throw error
    }
  }
  throw new NoCandidate("No combination passed graph structure, coverage and development replay")
}
