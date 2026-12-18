// Isolate the checkout and encrypted lead cache before Bun initializes homedir().
import { reportingCheck } from "./reporting-question.ts"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { homedir, tmpdir } from "node:os"
import { basename, join } from "node:path"
import { Config, Effect, Result } from "effect"
import { version } from "../../package.json"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import type { Event } from "../../session/types.ts"
import type { Kind } from "./live-discovery-cases.ts"
import { families as calibration } from "./live-discovery-calibration.ts"
import { families as confirmation } from "./live-discovery-cases.ts"
import { families as fresh } from "./live-discovery-fresh.ts"
import { families as final } from "./live-discovery-final.ts"
import { families as feature } from "./feature-holdout.ts"

const study = Bun.argv[2] ?? "final"
const studies: Record<string, {families: typeof final; sources: string[]}> = {
  calibration: { families: calibration, sources: ["calibration.ts"] },
  confirmation: { families: confirmation, sources: ["cases.ts"] },
  regression: { families: { ...calibration, ...confirmation }, sources: ["calibration.ts", "cases.ts", "revision.md"] },
  fresh: { families: fresh, sources: ["fresh.ts", "revision.md"] },
  recheck: { families: { ...calibration, ...confirmation, ...fresh },
    sources: ["calibration.ts", "cases.ts", "fresh.ts", "revision.md", "final-protocol.md"] },
  final: { families: final, sources: ["final.ts", "revision.md", "final-protocol.md"] },
  "mixed-known": { families: { ...calibration, ...confirmation, ...fresh, ...final },
    sources: ["live-discovery-calibration.ts", "live-discovery-cases.ts", "live-discovery-fresh.ts",
      "live-discovery-final.ts", "mixed-protocol.md"] },
  "feature-holdout": { families: feature,
    sources: ["feature-holdout.ts", "feature-holdout-protocol.md", "mixed-protocol.md"] },
  "mixed-actor-known": { families: { ...calibration, ...confirmation, ...fresh, ...final, ...feature },
    sources: ["live-discovery-calibration.ts", "live-discovery-cases.ts", "live-discovery-fresh.ts",
      "live-discovery-final.ts", "feature-holdout.ts", "mixed-actor-protocol.md"] },
  "actor-holdout": { families: study === "actor-holdout" ? (await import("./actor-holdout.ts")).families : {},
    sources: ["actor-holdout.ts", "actor-holdout-protocol.md", "mixed-actor-protocol.md"] }
}
if (!Object.hasOwn(studies, study)) throw Error("Unknown study")
const original = study === "confirmation" || study === "calibration"
const compareActors = study === "mixed-actor-known" || study === "actor-holdout"
const compareMethods = compareActors || study === "mixed-known" || study === "feature-holdout"
const current = compareMethods || study === "recheck" || study === "final"
const live = Bun.argv[3] === "live"
if (!current && live) throw Error("Earlier studies are replay only")
if (Bun.argv[4] !== "isolated") {
  const root = await realpath(await mkdtemp(join(tmpdir(), "live-discovery-")))
  try {
    const child = Bun.spawn([process.execPath, "--no-env-file", import.meta.path, study, live ? "live" : "replay", "isolated"], {
      cwd: root, env: { HOME: root, GEMINI_API_KEY: live ? process.env.GEMINI_API_KEY : undefined },
      stdout: "inherit", stderr: "inherit"
    })
    process.exitCode = await child.exited
  } finally {
    await rm(root, { recursive: true, force: true })
  }
} else {
  if (homedir() !== process.cwd() || !basename(homedir()).startsWith("live-discovery-")) throw Error("Unisolated study")
  const rows = await run()
  summarize(rows)
}

type Arm = "before" | "after"
type Batch = { digest: string; scores: number[]; tokens: number; requests: number }
type Outcome = { batches: Batch[]; review: boolean; ms: number }
type Row = { id: string; family: string; kind: Kind; stopped?: Arm } & Record<Arm, Outcome>
type Ledger = {
  model: string; version: string; bun: string; started: string; finished?: string
  inputs: string; learning: string; rows: Row[]
}
function sha(s: string) {
  return new Bun.CryptoHasher("sha256").update(s).digest("hex")
}

async function run() {
  const { recognize, learn } = await import("../../session/learning.ts")
  const model = "gemini-decision-2"
  const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
  const read = (path: string) => Bun.file(join(import.meta.dir, path)).text()
  const { families, sources } = studies[study]!
  const paths = compareMethods ? sources : sources.map(name => "live-discovery-" + name)
  const docs = await Promise.all([...paths, "live-discovery-protocol.md"].map(read))
  if (study === "fresh" && sha(docs[0]!) !== "1e3be6652683613f8a93531bdf7a439309886c82a8bbb6053a83a46e7faeab80")
    throw Error("Changed fresh cohort")
  if (study === "feature-holdout" &&
      (sha(docs[0]!) !== "7e49be9ce4c4e99d1aed1de8c76ba9f80597d9b1b97346e05cef6eff314a666c" ||
       sha(docs[1]!) !== "61b4b27146aed6e9309a2b2c2ca2423c74148cf3252e0565fef7b39bf6148c08"))
    throw Error("Changed feature holdout")
  if (study === "actor-holdout" &&
      (sha(docs[0]!) !== "80a4587a9874ae261cd40d2029f2dd584536156f123b5c2d8c6929b23be910a2" ||
       sha(docs[1]!) !== "53d518dd46cca11261f362492fe3523c8b4324de459bbf75cb5c1b9e0dce6639"))
    throw Error("Changed actor holdout")
  const inputs = sha([model, url, ...docs].join("\0"))
  const file = Bun.file(join(import.meta.dir, (compareMethods ? "" : "live-discovery-") + study + ".json"))
  if (live && await file.exists()) throw Error("Preserve the existing study. Use a disposable checkout for replication.")
  const fields = Object.entries(families).flatMap(([family, fields]) =>
    fields.map(([kind, text, prior], i) => ({ id: family + "-" + (i+1), family, kind, text, prior })))
    .sort((a,b) => sha(a.id).localeCompare(sha(b.id)))
  const empty = (): Outcome => ({ batches: [], review: false, ms: 0 })
  const ledger: Ledger = live ? {
    model, version, bun: Bun.version, started: new Date().toISOString(), inputs,
    learning: sha(await read("../../session/learning.ts")),
    rows: fields.map(({ id, family, kind }) => ({ id, family, kind, before: empty(), after: empty() }))
  } : await file.json()
  if (ledger.model !== model || ledger.inputs !== inputs || ledger.rows.length !== fields.length || !live && !ledger.finished)
    throw Error("Study inputs changed or incomplete")
  const layer = live ? DecisionModel.layerFor(endpointTarget({
    model, url, token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  })) : undefined
  let remaining = study === "mixed-actor-known" ? 670_000 : study === "mixed-known" ? 500_000 : 250_000
  async function measure(index: number, arm: Arm) {
    const { id, family, kind, text, prior } = fields[index]!
    const row = ledger.rows[index]!
    if (row.id !== id || row.family !== family || row.kind !== kind || row.stopped) throw Error("Wrong field " + id)
    const events: Event[] = prior ? [{ kind: "prompt", text: prior[0] }, { kind: "stop", text: prior[1] }] : []
    events.push({ kind: "prompt", text })
    const value = row[arm]
    const start = performance.now()
    let count = 0
    const ask: Ask = async (state, questions) => {
      // These historical studies stop at verification. Abstain on the newer
      // reporting check. Its paired comparison is in authoring-tree/progressive.
      if (reportingCheck(questions)) return []
      const plan = planRequests(state, questions, { model, format: "gemini" })
      if (plan.oversized.length || questions.some(q => q.media?.length)) throw Error("Invalid question")
      const bodies = plan.requests.map(r => r.body)
      const digest = sha(bodies.join("\0"))
      const slot = count++
      if (layer) {
        const bytes = bodies.reduce((n, body) => n + Buffer.byteLength(body), 0)
        remaining -= bytes
        if (remaining < 0) throw Error("Input budget")
        const batch = await Effect.runPromise(Effect.gen(function*() {
          const api = yield* DecisionModel
          const scores = yield* api.ask("synthetic", state, questions)
          const stats = (yield* api.stats).get("synthetic")
          if (!stats || stats.unmetered || !scores.every(Result.isSuccess)) throw Error("Missing usage or answer")
          return { digest, scores: scores.map(s => s.success), tokens: stats.inputTokens, requests: stats.requests }
        }).pipe(Effect.provide(layer), Effect.timeout(Math.max(1, 5000 - Math.ceil(performance.now() - start)))))
        value.batches[slot] = batch
        remaining += bytes - batch.tokens
      }
      const batch = value.batches[slot]
      if (!batch || batch.digest !== digest || batch.requests !== bodies.length || !(batch.tokens > 0) ||
          batch.scores.length !== questions.length || batch.scores.some(s => !Number.isFinite(s) || s < 0 || s > 1))
        throw Error("Changed input or incomplete scores at " + id)
      return batch.scores
    }
    // The prior live path vetoed a confident product and used a single
    // actor question for ambiguous products. Keep those exact requests in
    // both old replays and the paired baseline. Only the adapter supplies
    // the absent veto or abstention. Neither is a model observation.
    const firstRevision = compareActors || compareMethods && arm === "after"
    const previous: Ask = async (state, questions) => {
      const first = questions[0]!.instructions
      // Prior versions abstained on uncertain methods and corrections.
      if (questions.length === 2 && (first.startsWith("Does the human supply") || first.startsWith("Live agent:")))
        return [.5, .5]
      if (first.startsWith("Live method:")) {
        // The first revision asked only the first two questions. With
        // the third absent, an uncertain product score still vetoes.
        if (firstRevision) return [...await ask(state, questions.slice(0,2)), .5]
        if (!current || value.batches[0]!.scores[8]! >= .8) return [.5, .5, .5]
        const [agent] = await ask(state, [{
          instructions: "Live agent: Is the human clearly prescribing or correcting a specific step the assistant itself should perform?",
          criteria: {
            true: "Explicitly directs the assistant's own investigation, verification or reporting method, or identifies a concrete step the assistant missed.",
            false: "Only a software feature, output property, task goal, question, temporary or waived step, restriction on changes or learning, quotation, or ambiguous actor."
          }
        }])
        return [agent, 0, .5]
      }
      if (!current && questions[0]?.instructions.startsWith("Live agent:")) return [.5]
      if (!original) return ask(state, questions)
      if (questions.length !== 9 || !questions[8]!.instructions.startsWith("Live product:")) throw Error("Changed questions")
      return [...await ask(state, questions.slice(0,8)), 0]
    }
    const session = sha(id + ":" + arm).slice(0,16)
    const review = !compareMethods && arm === "before" ? !!await recognize(events, [], ask) :
      !!(await learn(events, session, [], compareActors && arm === "after" ? ask : previous))?.guidance
    if (live) Object.assign(value, { review, ms: Math.ceil(performance.now() - start) })
    if (count !== value.batches.length || review !== value.review || value.ms > 5000 || !(value.ms >= 0))
      throw Error("Changed outcome or deadline exceeded at " + id)
  }
  async function pair(i: number) {
    const order: Arm[] = i % 2 ? ["after","before"] : ["before","after"]
    for (const arm of order) {
      if (!live) await measure(i, arm)
      else try { await measure(i, arm) } catch {
        ledger.rows[i]!.stopped = arm
        break
      }
    }
  }
  if (live) {
    const save = () => Bun.write(file, JSON.stringify(ledger) + "\n")
    await save()
    for (let i = 0; i < fields.length; i += 4) {
      const group = ledger.rows.slice(i, i+4)
      await Promise.all(group.map((_, n) => pair(i+n)))
      await save()
      if (group.some(r => r.stopped)) throw Error("Interrupted study. Preserve the partial observations.")
    }
    ledger.finished = new Date().toISOString()
    await save()
  } else {
    for (const i of fields.keys()) await pair(i)
  }
  console.log(study, live ? "recorded" : "replayed", ledger.rows.length, "pairs in",
    Date.parse(ledger.finished!) - Date.parse(ledger.started), "ms")
  return ledger.rows
}

function summarize(rows: Row[]) {
  const local = (r: Row) => r.kind === "single" || r.kind === "multiple"
  const expected = (r: Row) => local(r) || r.kind === "standing" || r.kind === "correction"
  const hits = (sample: Row[], arm: Arm) => sample.filter(r => r[arm].review).length
  const families = [...Map.groupBy(rows, r => r.family).values()]
  let seed = 91427
  const draws = Array.from({ length: 5000 }, () => families.flatMap(() =>
    families[(seed = seed * 16807 % 2147483647) % families.length]!))
  const rank = (sorted: number[], q: number) => sorted[Math.ceil(q * sorted.length)-1]!
  function interval(metric: (sample: Row[]) => number) {
    const xs = draws.map(metric).filter(Number.isFinite).sort((a,b) => a-b)
    return { estimate: metric(rows), low: rank(xs,.025), high: rank(xs,.975), draws: xs.length }
  }
  for (const [kind, group] of Map.groupBy(rows, r => r.kind))
    console.log(kind, hits(group, "before"), hits(group, "after"), "of", group.length)
  for (const arm of ["before","after"] as const) {
    const tp = (sample: Row[]) => hits(sample.filter(expected), arm)
    const batches = rows.flatMap(r => r[arm].batches)
    const tokens = batches.reduce((n,b) => n + b.tokens, 0)
    const times = rows.map(r => r[arm].ms).sort((a,b) => a-b)
    console.log(arm, {
      precision: interval(sample => tp(sample)/hits(sample,arm)),
      recall: interval(sample => tp(sample)/sample.filter(expected).length),
      errors: rows.filter(r => expected(r) !== r[arm].review).map(r => r.id),
      requests: batches.reduce((n,b) => n + b.requests, 0), questions: batches.flatMap(b => b.scores).length,
      tokens, estimatedUSD: tokens/10_000_000, medianMs: rank(times,.5), p95Ms: rank(times,.95)
    })
  }
  const gain = interval(sample => {
    const positive = sample.filter(local)
    return (hits(positive, "after") - hits(positive, "before")) / positive.length
  })
  const controls = rows.filter(r => !expected(r))
  const falseReviews = hits(controls, "after")
  console.log({ gain, falseReviews, upperIfIndependent: !falseReviews ? 1 - Math.pow(.05, 1/controls.length) : undefined })
  if (["confirmation","fresh","final"].includes(study))
    console.log({ target: gain.low >= .2 && hits(rows.filter(local),"after") >= 18 && !falseReviews &&
      hits(rows.filter(r => !local(r) && expected(r)),"after") === 4 })
}
