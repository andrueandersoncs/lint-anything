// Read-only snapshots of the disposable desktop authoring study. Run before
// teaching and after each turn, while the checkout-private receipts are live.
// bun --no-env-file evals/session/desktop-author-audit.ts HOST CHECKOUT MANIFEST
import { Database } from "bun:sqlite"
import { lstatSync, readdirSync, realpathSync } from "node:fs"
import { homedir } from "node:os"
import { basename, dirname, join } from "node:path"
import { Schema } from "effect"
import { checkApplicable, incomplete, matches } from "../../session/engine.ts"
import { passageKeys, practiceScope } from "../../session/learning.ts"
import {
  examplesFile, fingerprint, Id, proposal, read, ready, ruleFile, Suite, verifyTraces, type Trace
} from "../../session/learning-store.ts"
import { verifyFresh } from "../../session/replay.ts"
import { hash, loadRules, validate } from "../../session/rules.ts"
import type { Ask } from "../../session/model.ts"
import type { State } from "../../session/state.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import { planRequests } from "../../src/decision-model.ts"
import { hash as digest } from "../../timeline/activity.ts"
import { configs } from "./hosts-project.ts"

const folders = { codex: "orchard-codex-trial", claude: "orchard-claude", antigravity: "orchard-antigravity" }
const names = ["teach1", "teach2", "transfer", "greeting", "waiver", "unseen", "nearMiss", "brief", "inline", "average"] as const
type Name = typeof names[number]
type Live = { id: string; state: string; revision: number; expires: number }
type Support = { candidate: string; session: string; entry: string }
type Impact = { id: string; kind: string; rule: string; version: string; sent: number; receipt: number | null;
  initial: string; intervention: string | null; correction: string | null }
const stat = (path: string) => lstatSync(path, { throwIfNoEntry: false })

// Never open an encrypted lead or inspect a transcript. A practice offer
// leaves a fingerprint even after a successful extraction consumes its token.
function privateRecords(cwd: string) {
  const dir = join(homedir(), ".cache/lint-anything/feedback")
  const file = join(dir, digest(cwd) + ".sqlite")
  if (!stat(file)) return
  if (!stat(dir)?.isDirectory() || !stat(file)?.isFile()) throw Error()
  using db = new Database(file, { readonly: true })
  const now = Date.now()
  return db.transaction(() => ({
    live: db.query<Live, [number]>("SELECT id,state,revision,expires FROM live WHERE expires>? ORDER BY expires").all(now),
    support: db.query<Support, [number]>("SELECT candidate,session,entry FROM support WHERE expires>?").all(now)
  }))()
}

type Batch = { host: Host; at: number; digest: string; scores: number[] }

async function ledger(file: string, host: Host) {
  if (!stat(file)?.isFile()) return []
  const lines = (await Bun.file(file).text()).split("\n")
  return lines.filter(Boolean).map(line => JSON.parse(line) as Batch).filter(b =>
    b.host === host && Number.isFinite(b.at) && Array.isArray(b.scores) &&
    b.scores.every(p => Number.isFinite(p) && p >= 0 && p <= 1))
}

// Reconstruct the request sent to the proxy, never a new provider request.
// This trial expects one active leaf. Repeated projected inputs can yield
// the same digest. Conflicting answers cannot establish a unique score.
async function proxyDecisions(rule: Rule, steps: Event[], batches: Batch[], prior: Event[] = []) {
  let scores: number[][] = []
  const ask: Ask = async (state, questions) => {
    const plan = planRequests(state, questions, { model: "desktop-trial", format: "system-one" })
    if (plan.oversized.length || plan.requests.length !== 1) throw Error()
    const wire = JSON.parse(plan.requests[0]!.body)
    const id = digest(JSON.stringify({ state, questions: wire.questions }))
    scores = batches.filter(b => b.digest === id && b.scores.length === questions.length).map(b => b.scores)
    return scores.length && scores.every(s => Bun.deepEquals(s, scores[0])) ? scores[0]! : questions.map(() => undefined)
  }
  const result = (verdict: string) => {
    const ambiguous = scores.some(s => !Bun.deepEquals(s, scores[0]))
    return { verdict: !scores.length ? "missing" : ambiguous ? "ambiguous" : verdict,
      batches: scores.length, scores: ambiguous ? null : scores[0] ?? null }
  }
  const match = async (events: Event[]) => {
    const applies = (await matches([rule], events, ask)).get(rule.id)
    return result(applies === true ? "match" : applies === false ? "veto" : "uncertain")
  }
  const prompt = await match([...prior, steps[0]!])
  const stops = []
  let priorViolation: number | undefined
  for (const [i, step] of steps.entries()) {
    if (step.kind !== "stop") continue
    const events = [...prior, ...steps.slice(0, i + 1)]
    const atStop = await match(events)
    const complete = !incomplete(events)
    if (!complete || atStop.verdict !== "match") {
      stops.push({ complete, match: atStop, verdict: !complete ? "incomplete" :
        atStop.verdict === "veto" ? "inapplicable" : "unavailable" })
      continue
    }
    const interventions = priorViolation === undefined || steps[priorViolation]?.text === step.text ? undefined :
      new Map([[rule.id, "event " + (prior.length + priorViolation + 1) + " (1-based)"]])
    const [decision] = await checkApplicable([rule], events, ask,
      [{ id: rule.id, applicable: true, verdict: "inconclusive" }], { interventions })
    if (decision?.verdict === "violation") priorViolation = i
    stops.push({ complete, match: atStop, ...result(decision!.verdict), resolved: !!decision?.resolves })
  }
  return { prompt, stops }
}

function impactRecords() {
  const file = ".lint-anything/cache/session-impact.sqlite"
  if (!stat(file)) return
  if (!stat(".lint-anything/cache")?.isDirectory() || !stat(file)?.isFile()) throw Error()
  using db = new Database(file, { readonly: true })
  return db.query<Impact, []>("SELECT id,kind,rule,version,sent,receipt,initial,intervention,correction FROM impact").all()
}

function outcomes(rows: Impact[]) {
  const count = (label: string) => rows.filter(r => r.initial === label).length
  return {
    matches: rows.length, disclosed: rows.filter(r => r.sent === 1).length,
    receipts: rows.filter(r => r.receipt !== null).length, delivered: rows.filter(r => r.receipt === 1).length,
    pass: count("pass"), violation: count("violation"), pending: count("pending"),
    missing: count("missing"), uncertain: count("uncertain"),
    interventions: rows.filter(r => r.intervention).length, corrected: rows.filter(r => r.correction).length
  }
}

function operations(events: Event[]) {
  const results = events.filter(e => e.kind === "result")
  const successes = results.filter(r => r.success === true && !r.incomplete && r.call &&
    events.slice(0, events.indexOf(r)).some(e => e.kind === "request" && !e.denied && !e.incomplete &&
    r.call === e.call && r.tool === e.tool && r.text === e.text))
  // Most shell operations have no identifiable target in hook evidence.
  const edits = successes.filter(r => r.text?.startsWith("edit file "))
  const stops = events.filter(e => e.kind === "stop")
  return {
    requests: events.filter(e => e.kind === "request").length, results: results.length,
    linkedSuccess: successes.length, failed: results.filter(e => e.success === false).length,
    unknown: results.filter(e => e.success === undefined).length,
    draftEdits: edits.filter(e => e.text?.startsWith("edit file .lint-anything/drafts/session/")).length,
    activeEdits: edits.filter(e => e.text?.startsWith("edit file .lint-anything/session/")).length,
    gaps: events.filter(e => e.incomplete).length, stops: stops.length, finalText: !!stops.at(-1)?.text
  }
}

function entries(path: string) {
  let p = ""
  for (const part of path.split("/")) {
    p = join(p, part)
    const s = stat(p)
    if (!s) return []
    if (!s.isDirectory()) throw Error()
  }
  return readdirSync(path).sort()
}

async function traces(path: string) {
  const source = await read(path)
  if (source === undefined) return []
  const values = Schema.decodeUnknownSync(Suite)(JSON.parse(source), { onExcessProperty: "error" })
  verifyTraces(values, false)
  return values
}

function labels(cases: readonly Trace[]) {
  const count = (label: string) => cases.filter(c => c.expect.at(-1) === label).length
  return {
    cases: cases.length, prefixes: cases.reduce((n,t) => n + t.expect.length, 0),
    pass: count("pass"), violation: count("violation"), inconclusive: count("inconclusive"),
    inapplicable: count("inapplicable"),
    exceptions: cases.filter(t => t.boundary === "exception" && ["pass","inapplicable"].includes(t.expect.at(-1)!)).length,
    nearMisses: cases.filter(t => t.boundary === "near-miss" && t.expect.at(-1) === "inapplicable").length
  }
}

function mismatches(id: string, reports: string[]) {
  const counts = new Map<string, number>()
  const valid = (value: string) => ["inapplicable", "inconclusive", "pass", "violation", "unknown"].includes(value)
  for (const report of reports) for (const row of report.split("\n")) {
    const [stage, rule, key, expected, observed] = row.split(" | ")
    if ((stage !== "Draft" && stage !== "Final") || rule !== id || !key?.match(/^[a-f0-9]{16}$/) ||
      !expected || !observed || expected === observed) continue
    const actual = observed.split(" → ")
    for (const [i, wanted] of expected.split(" → ").entries()) {
      const found = actual[i]
      if (!found || wanted === found || !valid(wanted) || !valid(found)) continue
      const label = stage + " " + wanted + " → " + found
      counts.set(label, (counts.get(label) ?? 0) + 1)
    }
  }
  return Object.fromEntries(counts)
}

async function review(id: string, support: readonly Trace[]) {
  const draft = ".lint-anything/drafts/session/" + id + "/"
  const path = ".lint-anything/history/session/" + id
  const active = await read(ruleFile(id))
  const files = entries(path).filter(f => f.endsWith(".md"))
  const history = await Promise.all(files.map(f => read(path + "/" + f)))
  const accepted = history.filter(h => h?.startsWith("# Session review of " + id + "\n") &&
    h.trimEnd().endsWith("Verified and activated " + id))
  const rejected = history.filter((h): h is string => !!h?.trimEnd().endsWith("Rejected. Previous version retained."))
  const report = accepted.at(-1)
  // The filename is the start of review. The history write follows the
  // replay of "hi", which can have exactly the same digest as a live greeting.
  const name = report && files[history.lastIndexOf(report)]
  const activeMatchesReport = !!active && !!report?.includes("\n→\n~~~~\n" + active + "\n~~~~\n")
  const activation = name && activeMatchesReport ? Math.max(
    Date.parse(name.slice(0,-3).replace(/T(\d\d)-(\d\d)-/, "T$1:$2:")),
    stat(path + "/" + name)!.mtimeMs
  ) : undefined
  const saved = await traces(examplesFile(id))
  const examples = await traces(draft + "examples.json")
  const final = await traces(draft + "final.json")
  const tried = await traces(draft + "tried.json")
  const consumed = !!final.length && Bun.deepEquals(tried.slice(-final.length), final)
  const savedFinal = !!final.length && Bun.deepEquals(saved.slice(-final.length), final)
  let freshPair = false
  try {
    verifyTraces(final)
    const earlier = [
      ...support, ...examples, ...(consumed ? tried.slice(0, -final.length) : tried),
      ...(savedFinal ? saved.slice(0, -final.length) : saved)
    ]
    verifyFresh(new Map([[id, earlier]]), final)
    freshPair = true
  } catch { /* incomplete, reused or missing final pair */ }
  // Compare every prefix against the recorded replay, without re-asking a
  // model. Draft and final examples are authored by the same coding agent.
  const replayed = saved.filter((t,i) => {
    const stage = savedFinal && i >= saved.length - final.length ? "Final" : "Draft"
    const expected = t.expect.join(" → ")
    return report?.includes("\n" + [stage,id,fingerprint(t),expected,expected].join(" | ") + "\n")
  })
  return { activation, summary: {
    draft: !!await read(draft + "rule.md"), draftExamples: labels(examples), final: labels(final),
    freshPair, consumed, savedFinal, saved: labels(saved), exactReplays: replayed.length,
    rejected: rejected.length, rejectedMismatches: mismatches(id, rejected),
    activated: accepted.length, activeMatchesReport
  } }
}

async function audit() {
  const [host, folder, manifestPath] = Bun.argv.slice(2) as [Host, string, string]
  const cwd = realpathSync(folder)
  if (!Object.hasOwn(folders, host) || basename(cwd) !== folders[host] || !stat(join(cwd,"candidate.tgz"))?.isFile()) throw Error()
  const file = realpathSync(manifestPath)
  if (file.startsWith(cwd + "/") || !stat(file)?.isFile()) throw Error()
  const manifest = await Bun.file(file).json() as Record<Name, string>
  const included = names.filter(n => !["unseen","nearMiss","brief","inline","average"].includes(n) || manifest[n] !== undefined)
  const expected = new Map(included.map(n => [digest(manifest[n].trim()), n]))
  if (expected.size !== included.length || expected.has(digest(""))) throw Error()
  process.chdir(cwd)
  if (stat(".lint-anything")?.isSymbolicLink()) throw Error()
  const handlers = (await read(configs[host]))?.match(/lint-anything\/scripts\/(prompt|tool|stop)\.js/g)?.length ?? 0
  const cache = privateRecords(cwd)
  const impact = impactRecords()
  const matches = impact?.filter(r => r.kind === "match") ?? []
  const batches = await ledger(join(dirname(file), "batches.jsonl"), host)
  const rules = await loadRules().catch(() => null)
  const versions = rules && validate(rules)
  const attributed = new Set<string>()
  const turns = (cache?.live ?? []).flatMap(({id, state, revision, expires}) => {
    const { events, seen, prompt } = JSON.parse(state) as State
    return events.flatMap((event,i) => {
      if (event.kind !== "prompt" || !event.text) return []
      const text = event.text
      const name = expected.get(digest(text.trim()))
      if (!name) return []
      const next = events.findIndex((e,j) => j > i && e.kind === "prompt")
      const steps = events.slice(i, next < 0 ? undefined : next)
      const practiceOffer = !!cache?.support.some(s => s.candidate === practiceScope(id) &&
        s.session === hash(text.trim().toLowerCase().replace(/\s+/g, " ")))
      // A match can disappear from the current active list. Join the impact
      // row to the originating event, including rules that later ceased to apply.
      const aligned = seen.length === events.length && seen.length === revision
      // Incomplete earlier work resets the event window, but the current
      // prompt ID still anchors the latest turn within the delivery IDs.
      const anchored = next === -1 && !!prompt && seen.at(-steps.length) === prompt
      const deliveries = aligned ? seen.slice(i, i + steps.length) : anchored ? seen.slice(-steps.length) : []
      const related = matches.filter(r => deliveries.some(delivery =>
        r.id === digest(JSON.stringify(["match",r.rule,r.version,id,hash(delivery + ":" + r.rule)]))))
      for (const row of related) attributed.add(row.id)
      return [{ name, id, text, steps, prior: events.slice(0, i), lastDelivery: expires - 86_400_000, summary: {
        exact: text === manifest[name], freshSession: aligned && i === 0, practiceOffer,
        ...operations(steps), impact: deliveries.length && impact ? outcomes(related) : null,
        currentDisclosures: deliveries.length && impact ? related.filter(r => r.sent === 1 && versions?.get(r.rule) === r.version).length : null
      } }]
    })
  })
  const candidates = entries(".lint-anything/candidates/session").filter(f => f.endsWith(".md")).map(f => f.slice(0,-3))
  const ids = new Set([...candidates, ...entries(".lint-anything/drafts/session"),
    ...entries(".lint-anything/history/session"), ...(rules?.map(r => r.id) ?? [])])
  const lessons = []
  let activation: number | undefined
  for (const id of ids) {
    if (!Schema.is(Id)(id)) { lessons.push({ invalid: true }); continue }
    const p = await proposal(id).catch(() => null)
    const evidence = p?.evidence ?? []
    const support = evidence.map(e => {
      const turn = turns.find(t => t.id === e.session && hash(t.id + ":" + t.text) === e.incident)
      const recorded = cache?.support.find(s => s.candidate === "session:" + id && s.session === e.session)
      return { live: e.origin === "live", source: turn?.name ?? null,
        credited: impact?.some(r => r.kind === "source" && r.rule === id &&
          r.id === digest(JSON.stringify(["feedback", id, e.session]))) ?? null,
        passageMatch: !!turn && !!recorded && Bun.deepEquals(JSON.parse(recorded.entry), passageKeys(turn.text)),
        examples: labels(e.examples) }
    })
    const reviewed = await review(id, evidence.flatMap(e => e.examples)).catch(() => undefined)
    if (rules?.length === 1 && rules[0]?.id === id && rules[0].criteria && p?.status === "promoted")
      activation = reviewed?.activation
    lessons.push({
      active: versions?.has(id) ?? null, status: p === null ? "invalid" : p?.status ?? null,
      procedural: !!p?.procedural, direct: !!p?.direct, ready: !!p && ready(p),
      eligibleEvidence: !!p && ready({...p, status: "pending"}), support,
      independentSessions: new Set(evidence.map(e => e.session)).size,
      review: reviewed?.summary ?? { invalid: true },
      credited: impact?.some(r => r.kind === "learned" && r.rule === id && r.version === versions?.get(id)) ?? null
    })
  }
  const after = batches.filter(b => activation !== undefined && b.at > activation)
  const proxyOnly: Partial<Record<Name, object>> = {}
  const prompts = Object.fromEntries(await Promise.all(names.map(async n => {
    const observed = turns.filter(t => t.name === n)
    const isProbe = n !== "teach1" && n !== "teach2"
    if (!observed.length) {
      // A new prompt can discard a prior incomplete event window. An exact
      // request digest still shows the proxy scored that input, but cannot
      // identify its conversation or establish host delivery or a Stop.
      if (isProbe && rules?.[0] && activation && manifest[n]) {
        const { prompt } = await proxyDecisions(rules[0], [{ kind: "prompt", text: manifest[n] }], after)
        if (prompt.batches) proxyOnly[n] = prompt
      }
      return [n, null]
    }
    const summaries = await Promise.all(observed.map(async turn => {
      if (!isProbe) return turn.summary
      // The private row is reserved immediately before the latest hook
      // assessment. Allow that assessment its five-second live deadline.
      const proxy = rules?.[0] && activation && turn.lastDelivery > activation
        ? await proxyDecisions(rules[0], turn.steps,
          after.filter(b => b.at <= turn.lastDelivery + 5_000 &&
            !observed.some(t => t.lastDelivery < turn.lastDelivery && t.lastDelivery + 5_000 >= b.at)), turn.prior)
        : null
      return { ...turn.summary, proxy }
    }))
    return [n, summaries]
  })))
  return {
    host, handlers, cache: !!cache, cachedSessions: cache?.live.length ?? 0,
    matchedSessions: new Set(turns.map(t => t.id)).size, prompts, proxyOnly,
    active: rules?.filter(r => r.criteria).length ?? null, candidates: candidates.length,
    pending: lessons.filter(l => l.status === "pending").length, lessons,
    impact: impact ? {
      learned: impact.filter(r => r.kind === "learned").length, sources: impact.filter(r => r.kind === "source").length,
      ...outcomes(matches), unattributed: matches.length - attributed.size
    } : null
  }
}

try { console.log(JSON.stringify(await audit())) }
catch {
  // Paths, raw SQLite errors and invalid file contents never enter reports.
  console.log(JSON.stringify({ error: "Invalid fixture or unreadable audit evidence" }))
  process.exitCode = 1
}
