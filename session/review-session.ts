// Agent-facing JSON helper. No selectors, tools or instructions recovered from
// examples are ever run. Verification uses the same decision path as live hooks.
import { renameSync } from "node:fs"
import { Schema } from "effect"
import { checkFeedbackScope } from "../learning/maintenance.ts"
import { claim, peek, withCache } from "../timeline/private-cache.ts"
import { sessionLearned } from "../timeline/sessions.ts"
import { evaluate } from "./engine.ts"
import type { Lead } from "./learning.ts"
import {
  examplesFile, exclusive, fingerprint, Id, proposal, proposalFile, read, ready, replace,
  ruleFile, safe, serializeProposal, Session, Suite, Summary, today, verifyTraces,
  type Proposal, type Trace
} from "./learning-store.ts"
import { withModel, type Ask } from "./model.ts"
import { loadRules, parseRule, serialize, validate } from "./rules.ts"
import { advance, type State } from "./state.ts"
import type { Rule } from "./types.ts"

const Record = Schema.Struct({
  action: Schema.Literal("record"), id: Id, session: Session, source: Schema.String,
  principle: Summary, scope: Summary, examples: Suite
})
const Review = Schema.Struct({ action: Schema.Literals(["review", "replay"]), id: Id })
const Refactor = Schema.Struct({ action: Schema.Literal("refactor"), id: Id, children: Schema.NonEmptyArray(Id) })
const Request = Schema.Union([Record, Review, Refactor])

async function record(input: typeof Record.Type) {
  const { id, session, source, principle, scope, examples } = input
  safe([principle, scope])
  const old = await proposal(id)
  if (old && (old.status !== "pending" || old.expires <= today()))
    throw new Error("Closed or expired proposal")
  if ((await loadRules()).some(r => r.id === id)) throw new Error("Review the existing rule")
  const key = "session:" + session
  const lead = withCache("read", db => peek<Lead>(db, key, source))
  if (!lead || lead.session !== session || (lead.id && lead.id !== id))
    throw new Error("Missing or unrelated feedback source")

  // Stage the screened record before claiming the source. No lock on the
  // private database while validating examples or waiting on a model. If
  // rename fails the database transaction rolls back the one-use claim.
  async function save(next?: Proposal) {
    const path = proposalFile(id)
    const staged = path + "." + crypto.randomUUID()
    if (next) await replace(staged, serializeProposal(next))
    try {
      if (!Bun.deepEquals(old, await proposal(id))) throw new Error("Proposal changed during validation")
      const saved = withCache("write", db => {
        if (!claim<Lead>(db, key, source)) return false
        if (next) renameSync(staged, path)
        return true
      })
      if (!saved) throw new Error("Source expired or recording failed. Check the proposal before retrying.")
    } finally {
      if (next) await replace(staged)
    }
  }
  if (lead.action === "conflict" && old) {
    await save({ ...old, status: "conflicted" })
    return console.log("Conflicted. Do not promote.")
  }
  if (lead.action !== "candidate" && lead.action !== "direct") throw new Error("Not supporting feedback")
  if (old?.evidence.some(e => e.incident === lead.incident)) {
    await save()
    return console.log("Already recorded")
  }
  verifyTraces(examples)
  // Check the short paraphrase against the actual message while it is still
  // available locally. Only the paraphrase survives in shared files.
  await checkFeedbackScope(old?.principle ?? principle, [lead.text], (old?.principle ?? principle) + " " + scope)
  const p: Proposal = {
    principle: old?.principle ?? principle,
    status: "pending",
    direct: !!old?.direct || (lead.origin === "live" && lead.action === "direct"),
    expires: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
    evidence: [...old?.evidence ?? [], { session, incident: lead.incident, origin: lead.origin, scope, examples }]
  }
  await save(p)
  console.log(proposalFile(id), ready(p) ? "Ready for verification." : "Inactive. Needs independent support.")
}

async function suite(path: string, required = true) {
  const data = await read(path)
  if (data === undefined && !required) return []
  if (!data) throw new Error("Missing replay evidence in " + path)
  const cases = Schema.decodeUnknownSync(Suite)(JSON.parse(data), { onExcessProperty: "error" })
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
    distinct.set(key, c)
  }
  return [...distinct.values()]
}

type Suites = Map<string, readonly Trace[]>

// Identical prefixes are asked once per graph. The model sees neither labels,
// future events nor example names. Unknown applicability never passes a gate.
async function replay(rules: Rule[], suites: Suites, ask: Ask, report: string[], label: string) {
  const decisions = new Map<string, Awaited<ReturnType<typeof evaluate>>>()
  let failures = 0
  for (const [id, cases] of suites) {
    for (const trace of cases) {
      const observed = []
      const state: State = { events: [], seen: [], active: [] }
      for (const [i, step] of trace.events.entries()) {
        // A host denial is known only AFTER the proposal was judged.
        const event = { ...step }
        if (event.denied) delete event.denied
        advance(state, event)
        const key = JSON.stringify(state.events)
        if (!decisions.has(key)) decisions.set(key, await evaluate(rules, state.events, ask))
        if (step.denied) event.denied = true
        const d = decisions.get(key)!.find(r => r.id === id)
        const value = d?.applicable === undefined ? "unknown" : d.verdict
        observed.push(value)
        if (value !== trace.expect[i]) failures++
      }
      const line = [label, id, fingerprint(trace), trace.expect.join(" → "), observed.join(" → ")].join(" | ")
      report.push(line)
      console.log(line)
    }
  }
  if (failures) throw new Error(`${failures} unexpected prefix decisions`)
}

// Extract only identical root conditions. A new routing node has no guidance
// or verdict. All leaf bodies, criteria and identities stay unchanged.
function extract(before: Rule[], {id, children}: typeof Refactor.Type): Rule[] {
  const selected = before.filter(r => children.includes(r.id))
  const match = selected[0]?.match
  if (before.some(r => r.id === id) || selected.length !== children.length || selected.length < 2 ||
    selected.some(r => !r.criteria || r.parents?.length || r.match !== match || r.evidence))
    throw new Error("Choose two or more distinct leaves with the same unrestricted root condition")
  return [{ id, match: match!, body: "" }, ...selected.map(r => ({ ...r, parents: [id], match: "The parent condition applies." }))]
}

async function commit(originals: Map<string, string | undefined>, changes: Map<string, string>) {
  const written: string[] = []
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

async function verify(request: typeof Review.Type | typeof Refactor.Type) {
  const { id, action } = request
  const draft = ".lint-anything/drafts/session/" + id
  const at = new Date().toISOString().replaceAll(":", "-")
  const history = `.lint-anything/history/session/${id}/${at}.md`
  const before = await loadRules()
  const original = before.find(r => r.id === id)
  const updates = action === "refactor" ? extract(before, request)
    : [parseRule(id, await read(draft + "/rule.md") ?? "")]
  const after = [...before.filter(r => !updates.some(u => u.id === r.id)), ...updates]
  // Match loadRules' filename order, including the extension. A change
  // in the order of peer questions can change the model's verdicts.
  after.sort((a, b) => ruleFile(a.id) < ruleFile(b.id) ? -1 : ruleFile(a.id) > ruleFile(b.id) ? 1 : 0)
  const versions = validate(after)
  const originals = new Map<string, string | undefined>()
  const changes = new Map<string, string>()
  for (const rule of updates) {
    const path = ruleFile(rule.id)
    const previous = await read(path)
    safe(previous)
    originals.set(path, previous)
    changes.set(path, serialize(rule))
  }
  const report = [`# Session review of ${id}`, "", "## Original rules", "", "~~~~",
    ...updates.map(r => originals.get(ruleFile(r.id)) ?? "(new)"), "~~~~", "",
    "## Proposed rules", "", "~~~~", ...changes.values(), "~~~~", "",
    "Graph | Rule | Example | Expected | Observed", "---|---|---|---|---"]
  const suites: Suites = new Map()
  // Any other applicable leaf can change compatibility. Include all saved
  // regressions, and require evidence from every affected descendant.
  const affected = new Set(updates.map(r => r.id))
  for (let n = 0; n < affected.size; n++) {
    for (const rule of after) if (rule.parents?.some(p => affected.has(p))) affected.add(rule.id)
  }
  for (const rule of before.filter(r => r.criteria)) {
    const saved = await suite(examplesFile(rule.id), false)
    if (saved.length) suites.set(rule.id, saved)
    if (affected.has(rule.id) && rule.id !== id) verifyTraces(saved)
  }
  const p = await proposal(id)
  const attempts = draft + "/tried.json"
  const tried = action === "refactor" ? [] : await suite(attempts, false)
  if (action !== "refactor") {
    if (!updates[0]!.criteria || (original && !original.criteria)) throw new Error("Review a leaf rule")
    if (!original && action === "review" && (!p || !ready(p))) throw new Error("Missing eligible feedback")
    const dev = combine([...(suites.get(id) ?? []), ...(p?.evidence.flatMap(e => e.examples) ?? []), ...tried,
      ...await suite(draft + "/examples.json")])
    verifyTraces(dev)
    if (!dev.some(t => t.boundary === "near-miss" && t.expect.at(-1) === "inapplicable") ||
        !dev.some(t => t.boundary === "exception" && ["pass", "inapplicable"].includes(t.expect.at(-1)!)))
      throw new Error("Include an allowed exception and an unrelated near miss")
    suites.set(id, dev)
    originals.set(examplesFile(id), await read(examplesFile(id)))
    originals.set(proposalFile(id), await read(proposalFile(id)))
    if (!original && p && action === "review") {
      for (const e of p.evidence) verifyTraces(e.examples)
      // Recording checked the principle and its scope together against each
      // correction. A scope summary alone can omit the behavior it limits.
      await checkFeedbackScope(p.principle, p.evidence.map(e => p.principle + " " + e.scope), serialize(updates[0]!))
      changes.set(proposalFile(id), serializeProposal({ ...p, status: "promoted" }))
    }
  }
  try {
    await withModel(async ask => {
      if (action === "refactor") await replay(before, suites, ask, report, "Before")
      await replay(after, suites, ask, report, "Draft")
      if (action !== "review") return
      const holdout = await suite(draft + "/final.json")
      verifyTraces(holdout)
      const all = combine([...suites.get(id)!, ...holdout])
      if (all.length !== suites.get(id)!.length + holdout.length) throw new Error("Use a fresh final pair")
      // Once opened, a holdout becomes development evidence even on failure.
      await replace(attempts, JSON.stringify([...tried, ...holdout], null, 2) + "\n")
      await replay(after, new Map([[id, holdout]]), ask, report, "Final")
      changes.set(examplesFile(id), JSON.stringify(all, null, 2) + "\n")
    }, 120_000)
    if (action === "replay") return
    if (JSON.stringify(before) !== JSON.stringify(await loadRules())) throw new Error("Active rules changed during replay")
    changes.set(history, [...report, "", "Verified and activated " + id, ""].join("\n"))
    await commit(originals, changes)
    if (action === "review" && !original && p && p.evidence.every(e => e.origin === "live"))
      sessionLearned(id, versions.get(id)!, p.evidence.map(e => e.session))
    console.log(history)
  } catch (error) {
    if (action !== "replay") await replace(history, [...report, "", "Rejected. Previous version retained.", ""].join("\n"))
    throw error
  }
}

try {
  const request = Schema.decodeUnknownSync(Request)(await Bun.stdin.json(), { onExcessProperty: "error" })
  await exclusive(() => request.action === "record" ? record(request) : verify(request))
} catch (error) {
  console.error(error instanceof Error && error.name === "Error" && safeMessage(error.message)
    ? error.message : "Invalid or unavailable session review. Check the request, evidence and decision model.")
  process.exitCode = 1
}

function safeMessage(message: string) {
  try { safe(message); return message.length < 256 && !message.includes("\n") } catch { return false }
}
