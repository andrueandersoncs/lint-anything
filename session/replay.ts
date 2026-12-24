import { withTrace } from "../src/trace-scope.ts"
import { assess, type Review } from "./assessment.ts"
import type { Context } from "./context.ts"
import { matches } from "./engine.ts"
import { earlierGuards, observeEarlier, type GuardScores } from "./enforcement.ts"
import { fingerprint, type Trace } from "./learning-store.ts"
import { changedCases, checkPatterns, missingContrasts, PatternError, type Expectations } from "./patterns.ts"
import type { Ask } from "./model.ts"
import { hash, serialize, validate } from "./rules.ts"
import { advance, restoreIntervention, type State } from "./state.ts"
import type { Decision, Guard, Host, Rule, Verdict } from "./types.ts"

export type Suites = Map<string, readonly Trace[]>
export type Ledger = Map<string, { decisions: Map<string, Decision>; active: State["active"]; context?: State["context"]; sent: Set<string> }>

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
    // A fresh prompt may discard broken history. Its trace position still
    // determines which example step the author labeled and where peers apply.
    yield { key, parent:state.events.length>1 ? previous : undefined, state, events: state.events, followUp,
      step:i+1, expected: trace.expect[i]! }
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
  const verdicts = new Map<string,Verdict>()
  for (const [id,traces] of suites) for (const t of traces) for (const {key,step,expected} of prefixes(t)) {
    const labels = result.get(key) ?? new Map<string,boolean>()
    function add(name: string, value: boolean) {
      if (labels.has(name) && labels.get(name)!==value)
        throw Error("Conflicting applicability labels for "+name+" at "+hash(key))
      labels.set(name,value)
    }
    const pair = JSON.stringify([key,id])
    if (verdicts.has(pair) && verdicts.get(pair) !== expected)
      throw Error("Conflicting verdict labels for "+id+" at "+hash(key))
    verdicts.set(pair,expected)
    add(id,expected !== "inapplicable")
    if (step === t.events.length) for (const [name,value] of Object.entries(t.peers ?? {})) {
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
  { key, parent, state, followUp }: { key: string; parent: string | undefined; state: State; followUp: boolean }, mode: Review = "graph", reuse?: Reuse, host: Host = "codex") {
  const cached = ledger.get(key)
  if (cached) {
    state.active = structuredClone(cached.active)
    if (cached.context) state.context = structuredClone(cached.context)
    return cached
  }
  const session = "replay"
  const run = (snapshot: State, evaluate: Ask, matches?: Map<string,number>) =>
    assess({ host, session, event:snapshot.events.at(-1)!, followUp },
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
    const partial = new Map([...matches].filter(([id],i)=>i%2===0 || !prompt && (id.startsWith("p:") || id.startsWith("g:"))))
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

export type UngradedDelivery = {suite:string; example:number; step:number; instruction:string}

// One disclosure per exact prefix and instruction, even when several
// examples branch at the same prompt. A later reply's peer label cannot
// establish whether the earlier prompt should have delivered guidance.
function* deliveryLocations(suites: Suites) {
  const seen = new Set<string>()
  for (const [suite,traces] of suites) for (const [index,trace] of traces.entries()) {
    for (const {key,step} of prefixes(trace)) {
      if (seen.has(key)) continue
      seen.add(key)
      yield {key,suite,example:index+1,step}
    }
  }
}

export function deliveryGaps(suites: Suites, source: Ledger | Ledger[], labels = expectations(suites)) {
  const ledgers = Array.isArray(source) ? source : [source]
  if (!ledgers.length) throw Error("Missing replay ledgers")
  const missing: UngradedDelivery[] = []
  for (const {key,suite,example,step} of deliveryLocations(suites)) {
    const sent = new Set<string>()
    for (const ledger of ledgers) {
      const row = ledger.get(key)
      if (!row) throw Error("Missing replay at "+suite+" example "+example+" step "+step)
      for (const instruction of row.sent) sent.add(instruction)
    }
    for (const instruction of sent) if (!labels.get(key)?.has(instruction))
      missing.push({suite,example,step,instruction})
  }
  return missing
}

// Missing evidence is neither an incorrect model decision nor a reason
// to optimize a rule until it stops firing. Ask for an independent label.
export class DeliveryGap extends Error {
  constructor(label: string, readonly gaps: UngradedDelivery[]) {
    const {suite,example,step,instruction} = gaps[0]!
    super(label+" has "+gaps.length+" ungraded "+(gaps.length===1 ? "delivery" : "deliveries")+
      ". Label "+instruction+" at "+suite+" example "+example+" step "+step+" using expect or peers.")
  }
}

export async function requireDeliveryLabels(rules: Rule[], suites: Suites, ask: Ask, ledger: Ledger,
  report: string[], label: string, labels = expectations(suites,rules)) {
  const {gaps,unwanted,ledgers} = await deliveryCoverage(rules,suites,ask,ledger,labels)
  for (const item of unwanted)
    note(report,[label+" unexpected delivery",item.host,item.instruction,item.suite,"example "+item.example,"step "+item.step].join(" | "))
  for (const gap of gaps)
    note(report,[label+" ungraded",gap.suite,"example "+gap.example,"step "+gap.step,gap.instruction].join(" | "))
  if (gaps.length) throw new DeliveryGap(label,gaps)
  if (unwanted.length) throw Error(label+" delivered an excluded instruction on "+unwanted[0]!.host+": "+unwanted[0]!.instruction)
  requireJudgments(suites,ledgers,labels,report,label)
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

// Only a failing, independently labeled (prefix, instruction) authorizes
// a correction. Unlabeled decisions of the very same rule stay frozen.
export type Defect = {
  id: string; suite: string; example: number; step: number
  expected: Verdict | boolean; observed: Verdict | boolean | "unknown" | "undelivered"
}
type Defects = Map<string,Map<string,Defect>>

export function defects(suites: Suites, baseline: Ledger, labels = expectations(suites)) {
  const result: Defects = new Map()
  const seen = new Set<string>()
  for (const [suite,cases] of suites) for (const [index,trace] of cases.entries()) {
    for (const {key,expected,step,events} of prefixes(trace)) {
      const row = baseline.get(key)!
      const differences = result.get(key) ?? new Map<string,Defect>()
      const actual = row.decisions.get(suite)
      const observed = actual?.applicable === undefined ? "unknown" : actual.verdict
      const position = {suite, example:index+1, step}
      if (observed !== expected) differences.set(suite,{...position,id:suite,expected,observed})
      // Final examples can share a prompt with a development trace. At
      // that prompt all previously established labels still apply. A
      // correct match alone cannot prove the instruction reached the agent.
      if (!seen.has(key)) {
        seen.add(key)
        for (const [id,applies] of labels.get(key)!) {
          if (differences.has(id)) continue
          const prior = row.decisions.get(id)?.applicable
          if (applies !== prior)
            differences.set(id,{...position,id,expected:applies,observed:prior ?? "unknown"})
          else if (applies && events.at(-1)?.kind==="prompt" && !row.sent.has(id))
            differences.set(id,{...position,id,expected:true,observed:"undelivered"})
        }
      }
      if (differences.size) result.set(key,differences)
    }
  }
  return result
}

function requireJudgments(suites:Suites, ledgers:Map<Host,Ledger>, labels:Expectations,
  report:string[], label:string) {
  const counts = failures()
  let total = 0
  for (const [host,ledger] of ledgers) {
    for (const [key,rows] of defects(suites,ledger,labels)) for (const item of rows.values()) {
      const {id,expected,observed} = item
      note(report,[label,host,id,item.suite,"example "+item.example,"step "+item.step,expected,observed].join(" | "))
      if (observed==="undelivered") counts.timing++
      else if (typeof expected==="boolean") counts.peers++
      else if (ledger.get(key)!.decisions.get(id)?.applicable !== (expected!=="inapplicable")) counts.applicability++
      else counts.verdicts++
      total++
    }
  }
  if (total) throw new Mismatch(total+" unexpected prefix decisions across harnesses",counts)
}

function corrected(defect: Defect | undefined, next?: Decision) {
  if (!defect || next?.applicable === undefined) return false
  if (typeof defect.expected === "boolean")
    return next.applicable === defect.expected && next.verdict === (defect.expected ? "inconclusive" : "inapplicable")
  return next.applicable === (defect.expected !== "inapplicable") && next.verdict === defect.expected
}

// A graph edit may change a peer question or the compatibility check even
// when the edited rule's own examples still pass. Compare every old decision
// at every prefix, including on traces labeled only for another rule.
export async function replay(rules: Rule[], suites: Suites, ask: Ask, report: string[], label: string,
  compare?: { before: Ledger; revising?: string; aliases?: Map<string, string>; repairs?: Defects; targets?: Set<string> }, avoided?: Reuse["avoided"]) {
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
        if (compare) {
          const old = compare.before.get(key)
          if (!old) throw new Error("Missing baseline prefix")
          if (first) for (const [peer, prior] of old.decisions) {
            if (peer === compare.revising) continue
            const next = decisions.get(compare.aliases?.get(peer) ?? peer)
            if (next && next.resolves === prior.resolves && corrected(compare.repairs?.get(key)?.get(peer),next)) continue
            if (!next || next.applicable !== prior.applicable || next.verdict !== prior.verdict ||
                next.resolves !== prior.resolves) {
              counts.peers++
              const outcome = (d?: Decision) => d?.resolves ? "verified correction" : d?.verdict ?? "removed"
              note(report, [label, peer, hash(key), "Preserve " + outcome(prior), outcome(next)].join(" | "))
            }
          }
          // A required prompt omitted on both sides is invisible to the
          // disclosure delta. An applicable repair must actually reach
          // the agent, even when other instructions fill the hook.
          if (first && compare.targets && prefix.events.at(-1)?.kind === "prompt")
            for (const peer of compare.targets) if (decisions.get(peer)?.applicable &&
                !sent.has(peer) && !active.some(op=>op.id===peer && op.disclosed)) {
              counts.timing++
              note(report,[label,peer,hash(key),"No guidance on the applicable prompt"].join(" | "))
            }
          const expected = new Set([...old.sent].map(peer => compare.aliases?.get(peer) ?? peer))
          for (const peer of new Set([...expected, ...sent])) {
            if (peer === compare.revising || expected.has(peer) === sent.has(peer)) continue
            const prior = old.decisions.get(peer), next = decisions.get(peer)
            if (prior?.applicable !== next?.applicable && next?.applicable === sent.has(peer) &&
                corrected(compare.repairs?.get(key)?.get(peer),next)) continue
            // Consolidation may remove a second copy of an already
            // disclosed instruction. A revision may free space for peers.
            const disclosed = active.some(op => op.id === peer && op.disclosed)
            if (compare.revising && disclosed) continue
            if (!sent.has(peer) && disclosed && [...compare.aliases?.values() ?? []].includes(peer)) continue
            note(report, [label, peer, hash(key), "Preserve disclosure at this prefix"].join(" | "))
            counts.peers++
          }
        }
        if (prefix.step === trace.events.length) for (const [peer,applies] of Object.entries(trace.peers ?? {})) {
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
  report: string[], label: string) {
  const peers = before.some(r => r.criteria && r.id !== id)
  const baseline = peers && await baselineFor(before,suites,ask)
  return replay(after, suites, ask, report, label, baseline ? { before: baseline, revising: id } : undefined)
}

export async function baselineFor(before: Rule[], suites: Suites, ask: Ask, host: Host = "codex") {
  const baseline: Ledger = new Map()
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
        await observe(baseline, before, ask, prefix, "graph", undefined, host)
    }
  }
  await Promise.all(Array.from({length:Math.min(4, groups.size)}, worker))
  return baseline
}

// Each host has its own event format and delivery channels. Share the
// review's exact request cache, never a different host's replay decisions.
export async function deliveryCoverage(rules: Rule[], suites: Suites, ask: Ask, codex?: Ledger,
  labels = expectations(suites,rules)) {
  const ledgers = new Map<Host,Ledger>()
  for (const host of ["codex","claude","antigravity"] as const)
    ledgers.set(host,host==="codex" && codex ? codex : await baselineFor(rules,suites,ask,host))
  const unwanted = []
  for (const {key,...position} of deliveryLocations(suites)) for (const [host,ledger] of ledgers)
    for (const instruction of ledger.get(key)!.sent) if (labels.get(key)?.get(instruction) === false)
      unwanted.push({host,instruction,...position})
  return {gaps:deliveryGaps(suites,[...ledgers.values()],labels),ledgers,unwanted}
}

// Unlike ordinary refactoring, a repair starts from an imperfect graph.
// Freeze every decision before selecting any candidate, including ungraded
// peers. Every error is still a hard failure on the proposed graph.
export async function repairControl(before: Rule[], suites: Suites, ask: Ask, report: string[]) {
  const labels = expectations(suites,before)
  const coverage = await deliveryCoverage(before,suites,ask,undefined,labels)
  const byHost = new Map<Host,Defects>()
  const failures: Defects = new Map()
  for (const [host,ledger] of coverage.ledgers) {
    const findings = defects(suites,ledger,labels)
    byHost.set(host,findings)
    for (const [key,rows] of findings) {
      const all = failures.get(key) ?? new Map<string,Defect>()
      for (const defect of rows.values()) {
        note(report,["Before",host,defect.id,hash(key),defect.expected,defect.observed,
          defect.suite+" example "+defect.example+" step "+defect.step].join(" | "))
        if (!all.has(defect.id)) all.set(defect.id,defect)
      }
      failures.set(key,all)
    }
  }
  return {before:coverage.ledgers.get("codex")!, failures, byHost, coverage}
}

export function repairComparison(control: Awaited<ReturnType<typeof repairControl>>, affected: Rule[]) {
  const ids = new Set(affected.map(r=>r.id))
  for (const rows of control.failures.values()) for (const id of rows.keys())
    if (!ids.has(id)) throw new PatternError("Include failing instruction in coordinated repair: "+id)
  // This replay compares Codex to its own baseline. A failure on another
  // host cannot license changing an already correct Codex decision.
  return {before:control.before, repairs:control.byHost.get("codex")!, targets:ids}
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

// Search complete combinations lazily. Only graph replay can choose a
// winner because each question can influence the scores of its neighbors.
export function* combinations<T>(axes: readonly (readonly T[])[], index=0): Generator<T[]> {
  if (index === axes.length) { yield []; return }
  for (const value of axes[index]!) for (const rest of combinations(axes,index+1)) yield [value,...rest]
}

// Optimize each axis with the other fixed. Include the original first so
// ties retain it. Holdouts are opened only by the separate activation gate.
export async function optimize(before: Rule[], graph: Rule[], draft: Rule, suites: Suites, ask: Ask, report: string[],
  alternatives: {
    matches: readonly string[]
    criteria: readonly NonNullable<Rule["criteria"]>[]
    guards?: readonly (Guard | null)[]
  }, options: { timely?: boolean } = {}) {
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
      const witnesses = axis==="criteria" ? earlierGuards([candidate]) : []
      const guards = new Map<string, GuardScores>()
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
          if (witnesses.length && !repeated)
            guards.set(key, await observeEarlier(witnesses,events,ask,prefix.parent ? guards.get(prefix.parent) : undefined))
          if (!applicable) {
            state.active = []
            continue
          }
          const row = await observe(ledger, rules, ask, prefix, {criteria:draft.id, binding:bindings.get(key), guards:guards.get(key)})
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
  const conditions = [draft, ...alternatives.matches.filter(match=>match!==draft.match).map(match=>({...draft,match}))]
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
  for (const choice of combinations([match,verdict])) {
    const m = choice[0]!, v = choice[1]!
    const selected = { ...m.candidate, enforce: v.candidate.enforce, criteria: v.candidate.criteria }
    const rules = graph.map(rule => rule.id === draft.id ? selected : rule)
    try {
      await checkPatterns(before,rules,ask,report,draft.id)
      checkContrasts(before,rules,suites,report,draft.id)
      const label = "Combined " + m.index + "/" + v.index
      const ledger = await reviewDraft(before, rules, suites, draft.id, ask, report, label)
      // Optimization may precede authoring missing peer labels. Existing
      // judgments must hold on every harness before choosing a winner.
      const labels = expectations(suites,rules)
      const {ledgers} = await deliveryCoverage(rules,suites,ask,ledger,labels)
      requireJudgments(suites,ledgers,labels,report,label)
      if (options.timely) timely(ledger, draft.id, cases)
      return selected
    } catch (error) {
      if (!(error instanceof Mismatch || error instanceof PatternError)) throw error
    }
  }
  throw new NoCandidate("No combination passed graph structure, coverage and development replay")
}
