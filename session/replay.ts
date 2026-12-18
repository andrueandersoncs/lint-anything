import { checkApplicable, evaluate, incomplete, matches } from "./engine.ts"
import { selectGuidance, undisclosed } from "./guidance.ts"
import { canGuide } from "./hosts.ts"
import { fingerprint, type Trace } from "./learning-store.ts"
import type { Ask } from "./model.ts"
import { hash, serialize, validate } from "./rules.ts"
import { advance, type State } from "./state.ts"
import type { Decision, Event, Rule } from "./types.ts"

export type Suites = Map<string, readonly Trace[]>
type Ledger = { rules: Rule[]; rows: Map<string, Map<string, Decision>> }

// Reconstruct the direct hook channel from the recorded decisions. The
// same active IDs can still result in a later disclosure if one body grows.
function delivery(ledger: Ledger, key: string, events: Event[], sent: Set<string>) {
  const decisions = ledger.rows.get(key)!
  for (const d of decisions.values()) if (d.applicable === false) sent.delete(d.id)
  const event = events.at(-1)!
  if (incomplete(events) || !canGuide({host:"codex", session:"replay", event}) ||
      event.kind === "request" && [...decisions.values()].some(d => d.verdict === "violation")) return new Set<string>()
  const selected = selectGuidance(ledger.rules, undisclosed(decisions.values(), sent))
  for (const id of selected) sent.add(id)
  return selected
}

function* prefixes(trace: Trace) {
  const state: State = { events: [], seen: [], active: [] }
  for (const [i, step] of trace.events.entries()) {
    // Only later prefixes can see a denial.
    const event = { ...step }
    if (event.denied) delete event.denied
    advance(state, event)
    yield { key: JSON.stringify(state.events), events: state.events, expected: trace.expect[i]! }
    if (step.denied) event.denied = true
  }
}

// The candidate sees every peer's evidence, including a trace scored as
// part of a longer sequence. Compare the final decision's observable input,
// so a new call label or an as-yet unseen denial cannot make a case fresh.
export function verifyFresh(suites: Suites, holdout: readonly Trace[],
  selectors: Iterable<readonly Pick<Trace, "events">[]> = []) {
  const reserved = new Set<string>()
  for (const trace of holdout) {
    let key = ""
    for (const prefix of prefixes(trace)) key = fingerprint(prefix, "freshness")
    if (reserved.has(key)) throw new Error("Use a fresh final pair")
    reserved.add(key)
  }
  for (const traces of suites.values()) for (const trace of traces) {
    for (const prefix of prefixes(trace))
      if (reserved.has(fingerprint(prefix, "freshness"))) throw new Error("Use a fresh final pair")
  }
  // A selector replay feeds the entire Stop sequence to the same graph,
  // including the proposed session rule, even for unrelated selectors.
  for (const cases of selectors) for (const example of cases)
    if (reserved.has(fingerprint(example, "freshness"))) throw new Error("Use a fresh final pair outside the selector examples")
}

function note(report: string[], line: string) {
  report.push(line)
  console.log(line)
}
class Mismatch extends Error {}

// A graph edit may change a peer question or the compatibility check even
// when the edited rule's own examples still pass. Compare every old decision
// at every prefix, including on traces labeled only for another rule.
export async function replay(rules: Rule[], suites: Suites, ask: Ask, report: string[], label: string,
  compare?: { before: Ledger; revising?: string; aliases?: Map<string, string> }) {
  const ledger: Ledger = { rules, rows: new Map() }
  let failures = 0
  for (const [id, cases] of suites) {
    for (const trace of cases) {
      const observed = []
      const priorSent = new Set<string>(), sent = new Set<string>()
      for (const { key, events, expected } of prefixes(trace)) {
        if (!ledger.rows.has(key)) {
          const decisions = new Map((await evaluate(rules, events, ask)).map(d => [d.id, d]))
          ledger.rows.set(key, decisions)
          if (compare) {
            const old = compare.before.rows.get(key)
            if (!old) throw new Error("Missing baseline prefix")
            for (const [peer, prior] of old) {
              if (peer === compare.revising) continue
              const next = decisions.get(compare.aliases?.get(peer) ?? peer)
              if (!next || next.applicable !== prior.applicable || next.verdict !== prior.verdict) {
                failures++
                note(report, [label, peer, hash(key), "Preserve " + prior.verdict, next?.verdict ?? "removed"].join(" | "))
              }
            }
          }
        }
        if (compare) {
          const prior = delivery(compare.before, key, events, priorSent)
          const current = delivery(ledger, key, events, sent)
          const expected = new Set([...prior].map(peer => compare.aliases?.get(peer) ?? peer))
          for (const peer of new Set([...expected, ...current])) {
            if (peer === compare.revising || expected.has(peer) === current.has(peer)) continue
            // Consolidation may remove a second copy of an already
            // disclosed instruction. A revision may free space for peers.
            if (compare.revising && sent.has(peer)) continue
            if (!current.has(peer) && sent.has(peer) && [...compare.aliases?.values() ?? []].includes(peer)) continue
            note(report, [label, peer, hash(key), "Preserve disclosure at this prefix"].join(" | "))
            failures++
          }
        }
        const decision = ledger.rows.get(key)!.get(id)
        const value = decision?.applicable === undefined ? "unknown" : decision.verdict
        observed.push(value)
        if (value !== expected) failures++
      }
      note(report, [label, id, fingerprint(trace), trace.expect.join(" → "), observed.join(" → ")].join(" | "))
    }
  }
  if (failures) throw new Mismatch(`${failures} unexpected prefix decisions`)
  return ledger
}

// An amendment is allowed to change the rule under review. Assess the peers
// on the same evidence even if the original graph did not contain this rule.
export async function reviewDraft(before: Rule[], after: Rule[], suites: Suites, id: string, ask: Ask, report: string[], label: string) {
  const peers = before.some(r => r.criteria && r.id !== id)
  const baseline: Ledger = { rules: before, rows: new Map() }
  if (peers) for (const cases of suites.values()) for (const trace of cases) {
    for (const { key, events } of prefixes(trace)) {
      if (!baseline.rows.has(key)) baseline.rows.set(key, new Map((await evaluate(before, events, ask)).map(d => [d.id, d])))
    }
  }
  await replay(after, suites, ask, report, label, peers ? { before: baseline, revising: id } : undefined)
}

type Counts = { expected: number; predicted: number; correct: number; errors: number; pruned: number }

// Optimize each axis with the other fixed. Include the original first so
// ties retain it. Holdouts are opened only by the separate activation gate.
export async function optimize(before: Rule[], graph: Rule[], draft: Rule, suites: Suites, ask: Ask, report: string[],
  alternatives: { matches: readonly string[]; criteria: readonly NonNullable<Rule["criteria"]>[] }) {
  const cases = suites.get(draft.id)!
  const choose = async (axis: "match" | "criteria", candidates: Rule[]) => {
    const exact: { candidate: Rule; index: number }[] = []
    for (const [index, candidate] of candidates.entries()) {
      const rules = graph.map(rule => rule.id === draft.id ? candidate : rule)
      validate(rules)
      const seen = new Map<string, string>()
      const score: Counts = { expected: 0, predicted: 0, correct: 0, errors: 0, pruned: 0 }
      for (const trace of cases) for (const { key, events, expected } of prefixes(trace)) {
        if (seen.has(key)) {
          if (seen.get(key) !== expected) throw new Error("Conflicting labels at a shared prefix")
          continue
        }
        seen.set(key, expected)
        const applicable = expected !== "inapplicable"
        let truth: boolean, predicted: boolean
        if (axis === "match") {
          const matched = await matches(rules, events, ask)
          const decision = matched.get(draft.id)
          const pruned = draft.parents?.length && draft.parents.every(id => matched.get(id) === false)
          if (applicable && pruned) score.pruned++
          if (decision !== applicable) {
            score.errors++
            note(report, ["Mismatch " + axis + " " + index, draft.id, hash(key), String(applicable),
              pruned ? "pruned by parent" : String(decision ?? "unknown")].join(" | "))
          }
          truth = applicable
          predicted = decision === true
        } else {
          if (!applicable || events.at(-1)?.kind === "prompt") continue
          const [decision] = await checkApplicable([candidate], events, ask,
            [{ id: draft.id, applicable: true, verdict: "inconclusive" }])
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
  const match = await choose("match", [draft, ...alternatives.matches.map(match => ({ ...draft, match }))])
  const verdict = await choose("criteria", [draft, ...alternatives.criteria.map(criteria => ({ ...draft, criteria }))])
  if (!match.length || !verdict.length) throw new Error("No exact development candidate for " +
    [!match.length && "applicability", !verdict.length && "verdicts"].filter(Boolean).join(" and "))
  // Isolated winners may change the provider's peer batches. Try only
  // eligible combinations and require an exact end-to-end replay.
  for (const m of match) for (const v of verdict) {
    const selected = { ...draft, match: m.candidate.match, criteria: v.candidate.criteria }
    const rules = graph.map(rule => rule.id === draft.id ? selected : rule)
    try {
      await reviewDraft(before, rules, suites, draft.id, ask, report, "Combined " + m.index + "/" + v.index)
      return selected
    } catch (error) {
      if (!(error instanceof Mismatch)) throw error
    }
  }
  throw new Error("No combination preserved all development decisions")
}
