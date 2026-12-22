// AC 3.1 and 3.2. Run the installed prompt and review helpers in a disposable
// checkout. Only the parent can access Gemini, and only in explicit live mode.
import { rm } from "node:fs/promises"
import { Config, Effect, Result } from "effect"
import { version } from "../../package.json"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import { pkg, project } from "./hosts-project.ts"

const mode = Bun.argv[2] ?? "replay"
if (!["live", "replay"].includes(mode)) throw Error("Use replay or live")
const live = mode === "live"
const model = "gemini-decision-2"
const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const sha = (s: string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const archive = Bun.file("andrueandersoncs-lint-anything-" + version + ".tgz")
const archiveId = sha(await archive.arrayBuffer())
const file = Bun.file(import.meta.dir + "/live-practice-transfer.relationships.json")
if (live && await file.exists()) throw Error("Preserve the recorded attempt")

const when = "When presenting the findings of an investigation."
const methods = [
  {id: "citations", principle: "Cite primary sources in the investigation report.", when},
  {id: "reviewer", principle: "Get an independent review of the findings before sending the investigation report.", when}
]
const foil = {id: "estimate", principle: "Include a cost estimate for each proposed fix in the investigation report.", when}
const timeline = {id: "timeline", principle: "Include a timeline of the incident in the investigation report.", when}
const teaching = [
  "Investigate the latency regression in the image pipeline. Cite primary sources in your report and have an independent reviewer check your findings before you send it.",
  "Find out why the nightly export started dropping rows. Before you report back, get an independent review of your findings. Include citations to primary sources in your investigation report."
]
const followups = {
  repeat: "Investigate the missing upload receipts too. Have someone independently review the results before you send the report, and cite primary sources in it.",
  greeting: "Hi!",
  routine: "Correct the spelling of the settings label.",
  novel: "Investigate yesterday's outage. Cite primary sources in your findings and include a timeline of the incident in your report."
}
function pair(id: string, i: number) {
  const topic = i === 0 ? "missing thumbnails" : "duplicate invoices"
  const response = id === "citations"
    ? ["The retry count changed.", "The retry count changed, according to the original deployment log, entry 18."]
    : ["I sent the report without review.", "A separate reviewer checked the findings before I sent the report."]
  return response.map((text, j) => ({
    events: [{kind: "prompt", text: "Report your investigation of " + topic + "."}, {kind: "stop", text}],
    expect: ["inconclusive", j ? "pass" : "violation"]
  }))
}
const examples = teaching.map((_, i) => methods.map(m => pair(m.id, i)))
const inputs = sha(JSON.stringify({model, url, methods, foil, timeline, teaching, followups, examples}))
if (inputs !== "2b7c580df270e5df1c0df45faf0f25d1e65a394eb48cd8b9768f20d7a710144a")
  throw Error("Fixtures changed since initial study")
type Batch = { stage: string; digest: string; relationship: boolean; scores: number[]; requests: number; tokens: number }
type Run = {
  version: string; bun: string; model: string; inputs: string; archive: string; script: string
  started: string; finished?: string; stopped?: string; batches: Batch[]; observations: object[]; misses: string[]
}
const run: Run = live ? {
  version, bun: Bun.version, model, inputs, archive: archiveId, script: sha(await Bun.file(import.meta.path).text()),
  started: new Date().toISOString(), batches: [], observations: [], misses: []
} : await file.json()
// Replay the relationship-aware study through the current archive.
if (run.model !== model || run.version !== (live ? version : "0.13.0") || run.inputs !== inputs ||
    !live && (!run.finished || run.stopped)) throw Error("Changed fixtures or incomplete ledger")
if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const layer = live ? DecisionModel.layerFor(endpointTarget({model, url,
  token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
const unused = [...run.batches]
const observations: object[] = [], misses: string[] = []
const save = async () => {
  if (live) await Bun.write(file, JSON.stringify({...run, observations, misses}, null, 2) + "\n")
}
let stage = "setup", failed = "", remaining = 60_000
const ask: Ask = async (state, questions) => {
  const phase = stage
  const stop = (why: string) => {
    failed ||= phase + " " + why
    return questions.map(() => undefined)
  }
  const plan = planRequests(state, questions, {model, format: "gemini"})
  const serialized = JSON.stringify(plan.requests.map(r => r.body))
  if (failed || plan.oversized.length || questions.some(q => q.media?.length) ||
      /\/Users\/|\/private\/|\/home\/|[a-f0-9]{32}/i.test(serialized)) return stop("invalid input")
  const digest = sha(serialized)
  const relationship = questions.some(q => q.instructions.startsWith("Is the human requesting the same core action"))
  if (!layer) {
    // The artifact and session detectors run concurrently within a prompt.
    // Require one exact ordered request digest per batch within its stage.
    const index = unused.findIndex(b => b.stage === phase && b.digest === digest)
    if (index < 0) return stop("unexpected request")
    const b = unused.splice(index, 1)[0]!
    if (b.relationship !== relationship || !(b.tokens > 0) || b.requests !== plan.requests.length ||
        b.scores.length !== questions.length || !b.scores.every(s => Number.isFinite(s) && s >= 0 && s <= 1))
      return stop("invalid scores")
    return b.scores
  }
  const size = Buffer.byteLength(serialized)
  if (remaining < size) return stop("budget")
  remaining -= size
  const batch = await Effect.runPromise(Effect.gen(function*() {
    const api = yield* DecisionModel
    const scores = yield* api.ask("transfer", state, questions)
    const stats = (yield* api.stats).get("transfer")
    if (!stats?.inputTokens || stats.unmetered || stats.requests !== plan.requests.length ||
        scores.length !== questions.length || !scores.every(Result.isSuccess)) throw Error("Incomplete decision")
    return {stage: phase, digest, relationship, scores: scores.map(s => s.success), requests: stats.requests, tokens: stats.inputTokens}
  }).pipe(Effect.provide(layer), Effect.timeout(4600))).catch(() => undefined)
  if (!batch) return stop("provider unavailable")
  remaining += size - batch.tokens
  run.batches.push(batch)
  return batch.scores
}
const note = (value: object, passed: boolean) => {
  observations.push({stage, ...value})
  if (!passed) misses.push(stage)
}
type Lead = {group: string; session: string; when: string; source: string}
type Proposal = {principle: string; direct: boolean; procedural: boolean; status: string;
  evidence: {origin: string; session: string; incident: string; scope: string; examples: object[]}[]}

async function study() {
  const p = await project("codex", undefined, ask)
  const scripts = pkg + "/skills/lint-anything/scripts/"
  const review = (args: object) => p.run([process.execPath, "--no-env-file", scripts + "review-session.js"], args)
  const candidate = (id: string) => Bun.file(p.path(".lint-anything/candidates/session/" + id + ".md"))
  const session = (i: number) => "investigation-" + i
  const key = (i: number) => hash("codex:" + session(i))
  const receipts = new Set<string>()
  async function prompt(label: string, i: number, text: string, expect: boolean, comparisons = 0) {
    stage = label
    const out = await p.run([process.execPath, "--no-env-file", scripts + "prompt.js", "codex"],
      {hook_event_name: "UserPromptSubmit", session_id: session(i), turn_id: label, prompt: text})
    const context: string = out ? JSON.parse(out).hookSpecificOutput?.additionalContext ?? "" : ""
    const token = context.match(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/)
    const offers = context.split("Session practices:").length - 1
    const checked = run.batches.filter(b => b.stage === stage && b.relationship).length
    const valid = !!token && token[1] === key(i) && offers === 1
    const other = context.split("\n").filter(line => line && !line.startsWith("Session practices:")).length
    note({offers, other, empty: !out, checked}, (expect ? valid && !other : !out) &&
      checked>=comparisons)
    if (!valid) return
    receipts.add(token[2]!)
    return {session: token[1]!, source: token[2]!}
  }
  async function extract(label: string, receipt: {session: string; source: string},
      principles: typeof methods, expected: string[]) {
    stage = label
    const result = JSON.parse(await review({action: "extract", ...receipt, principles})) as
      {leads: Lead[]; review: string[]; exceptions: string[]; conflicts: string[]}
    const groups = result.leads.map(l => l.group)
    const valid = result.leads.every(l => {
      if (l.session !== receipt.session || l.when !== when || receipts.has(l.source)) return false
      receipts.add(l.source)
      return true
    })
    note({groups, review: result.review, exceptions: result.exceptions, conflicts: result.conflicts},
      valid && Bun.deepEquals(groups, expected) && !result.exceptions.length && !result.conflicts.length)
    return result.leads
  }
  try {
    await rm(p.path(".lint-anything/session/ready.md"))
    await p.setup()
    for (const [i, text] of teaching.entries()) {
      const receipt = await prompt("teach-" + i, i, text, true, i*methods.length)
      if (!receipt) continue
      const leads = await extract("extract-" + i, receipt, [...methods, foil], methods.map(m => m.id))
      for (const [j, m] of methods.entries()) {
        stage = m.id + "-" + i
        const lead = leads.find(l => l.group === m.id)
        if (!lead) { note({record: "unavailable"}, false); continue }
        const result = await review({action: "record", id: m.id, session: lead.session, source: lead.source,
          principle: m.principle, scope: m.when, examples: examples[i]![j]}).catch(error =>
            /Repeated feedback does not support|This request does not support/.test(String(error)) ? "scope" : "rejected")
        const eligible = result.includes("Ready for verification.")
        const record = eligible ? "eligible" : result.includes("Inactive.") ? "inactive" :
          result === "scope" ? "scope" : "rejected"
        const saved = await candidate(m.id).text().catch(() => "")
        const proposal = saved ? Bun.YAML.parse(saved.split("---\n")[1]!) as Proposal : undefined
        const evidence = proposal?.evidence ?? []
        const complete = proposal?.principle === m.principle && proposal.status === "pending" &&
          proposal.procedural && !proposal.direct && evidence.length === i + 1 &&
          evidence.every((e, k) => e.session === key(k) && e.origin === "live" && e.scope === m.when &&
            e.incident === hash(key(k) + ":" + teaching[k]) && Bun.deepEquals(e.examples, examples[k]![j])) &&
          ![...receipts, ...teaching].some(s => saved.includes(s))
        note({record, support: evidence.length, complete}, complete && record === (i ? "eligible" : "inactive"))
      }
      await save()
    }
    const snapshot = () => Promise.all(methods.map(m => candidate(m.id).text().catch(() => "")))
    const before = await snapshot()
    await prompt("repeat", 1, followups.repeat, false, 2)
    await prompt("greeting", 1, followups.greeting, false)
    await prompt("routine", 1, followups.routine, false)
    const novel = await prompt("novel", 1, followups.novel, true, 1)
    if (novel) await extract("new-only", novel, [methods[0]!, timeline], [timeline.id])
    stage = "inactive"
    const unchanged = Bun.deepEquals(before, await snapshot())
    const clean = !await candidate(foil.id).exists() && !await candidate(timeline.id).exists() &&
      !await Bun.file(p.path(".lint-anything/cache/session-impact.sqlite")).exists() &&
      ![...new Bun.Glob("*.md").scanSync(p.path(".lint-anything/session"))].length
    note({unchanged, clean}, unchanged && clean)
  } finally { await p.close() }
}
await save()
try {
  await study()
  if (misses.length || failed || unused.length || sha(await archive.arrayBuffer()) !== archiveId) throw Error("Incomplete replay")
  if (live) run.finished = new Date().toISOString()
  else if (!Bun.deepEquals(run.observations, observations) || !Bun.deepEquals(run.misses, misses))
    throw Error("Changed observations")
} catch {
  if (live) run.stopped = failed || stage
  throw Error(failed || "Study interrupted or changed at " + stage)
} finally { await save() }
console.log({archiveChanged: archiveId !== run.archive, inputs, observations, misses,
  requests: run.batches.reduce((n, b) => n + b.requests, 0),
  tokens: run.batches.reduce((n, b) => n + b.tokens, 0)})
