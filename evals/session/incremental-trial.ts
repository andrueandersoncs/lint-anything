// AC 4.4. Only the explicit live mode can issue paid requests. Default to
// reconstructing every ordered provider input and outcome from saved scores.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests, type Question } from "../../src/decision-model.ts"
import { hash } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import { fixture, model, sample, studyName, url, type Arm, type Pair, type Study } from "./incremental-plan.ts"
import { archived } from "./incremental-sources.ts"

const key = hash(url + " " + model)
const sha = (s: string) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const elapsed = (start: number) => Math.round((performance.now() - start) * 100) / 100

// Hash the assessed code, excluding the host dispatcher. This experiment
// explicitly supplies each arm, independent of which path installed hooks use.
async function fingerprint(study: Study) {
  const sources = await Promise.all([
    ...(study === "initial" ? [] : ["incremental-revision.md"]),
    ...(study === "holdout" ? ["incremental-holdout.ts"] : []),
    ...(study === "confirm" ? ["incremental-confirmation.md","incremental-confirm.ts","incremental-software.ts","incremental-report.ts"] : []),
    "incremental-protocol.md", "incremental-plan.ts", "incremental-domains.ts", "incremental-trial.ts",
    "../../src/decision-model.ts", "../../session/engine.ts", "../../session/rules.ts",
    "../../session/state.ts", "../../session/runtime.ts", "../../session/hosts.ts", "../../session/guidance.ts",
    "../../session/privacy.ts"
  ].map(async name => {
    const contents = await Bun.file(import.meta.dir + "/" + name).text()
    return name.endsWith("runtime.ts") ? contents.split("async function handle(")[0]! : contents
  }))
  return sha(sources.join("\0"))
}

type Batch = {
  digest: string; matches: boolean; scores: (number | null)[]
  requests: number; tokens: number; unmetered: number; ms: number
}
export type Row = {
  index: number; arm: Arm; prefix: number; ms: number; batches: Batch[]
  matched: string[]; disclosed: string[]; missing: string[]; extra: string[]; skipped: string[]
  passes: string[]; violations: string[]; blocked: boolean; resolved: boolean; chars: number
  verdicts: string; reused: number; exact: boolean
}
type Ledger = {
  model: string; source: string; bun: string; started: string; finished?: string
  rows: Row[]; stopped?: { index: number; arm: Arm; prefix: number; reason: string; batches: Batch[]; ms: number }
}
type Mode = "live" | "replay" | "plan"

async function provider() {
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const target = endpointTarget({url, model, token})
  const layer = DecisionModel.layerFor(target)
  return (state: string, questions: readonly Question[]) => Effect.runPromise(Effect.gen(function*() {
    const api = yield* DecisionModel
    const answers = yield* api.ask("incremental", state, questions)
    const usage = (yield* api.stats).get("incremental")
    if (!usage) throw Error("Missing Gemini usage")
    return {
      scores: answers.map(a => Result.isSuccess(a) ? a.success : null),
      requests: usage.requests, tokens: usage.inputTokens, unmetered: usage.unmetered
    }
  }).pipe(Effect.provide(layer), Effect.timeout(90_000)))
}

export async function trial(mode: Mode, study: Study = "initial") {
  const suffix = study === "initial" ? "" : "-" + study
  const file = Bun.file(import.meta.dir + "/incremental" + suffix + "-observations.json")
  const pairs = await sample(study)
  const budget = study === "controls" ? 500_000 : study === "regression" ? 4_000_000 : 10_000_000
  const source = await fingerprint(study)
  const live = mode === "live"
  if (live && await file.exists()) throw Error("Preserve the previous run")
  const saved: Ledger | undefined = mode === "replay" ? await file.json() : undefined
  const pin = archived[study]
  const allowed = pin && pin.replay.includes(source) && saved?.source === pin.source
  if (saved && (source !== saved.source && !allowed || saved.model !== model)) throw Error("Unexpected source or model " + source)
  const send = live ? await provider() : undefined
  const data: Ledger = {model, source, bun: Bun.version, started: new Date().toISOString(), rows: []}
  const save = async () => { if (live) await Bun.write(file, JSON.stringify(data) + "\n") }
  let charged = 0
  const halt = Symbol("incomplete")
  await save()

  async function run(pair: Pair, arm: Arm) {
    const {rules, events} = fixture(pair, study)
    const {domain, index, expected} = pair
    const session = hash(domain.name)
    const state: State = {events: [], active: [], seen: []}
    const incremental = arm === "E" ? {model: key, matches: new Map<string,number>()} : undefined
    const reached = new Set<string>()
    for (const [prefix, event] of events.entries()) {
      const recorded = saved?.rows[data.rows.length]
      if (saved && !recorded) {
        if (saved.stopped?.index === index && saved.stopped.arm === arm && saved.stopped.prefix === prefix) throw halt
        throw Error("Incomplete recording")
      }
      const batches: Batch[] = []
      if (!incremental) reached.clear()
      const start = performance.now()
      function stop(reason: string): never {
        data.stopped = {index, arm, prefix, batches, reason, ms: elapsed(start)}
        throw halt
      }
      advance(state, event)
      const result = await assess({host:"codex", session, event},
        {session, state, id: hash(session + prefix), prior: [], revision: prefix + 1}, rules, async (text, questions) => {
          // With one projection per level, all these batches are sequential.
          const matches = questions[0]!.instructions.startsWith("Match [")
          const ids = questions.map(q => q.instructions.split("[")[1]!.split("]")[0]!)
          if (matches) for (const id of ids) reached.add(id)
          const plan = planRequests(text, questions, {model, format:"gemini"})
          if (plan.oversized.length) throw Error("Oversized decision")
          const digest = sha(plan.requests.map(r => r.body).join("\0"))
          let batch: Batch
          if (recorded) {
            batch = recorded.batches[batches.length]!
            if (!batch || batch.digest !== digest || batch.matches !== matches || batch.scores.length !== questions.length ||
                batch.requests !== plan.requests.length || batch.scores.some(s => s !== null && !(s >= 0 && s <= 1)))
              throw Error("Provider input mismatch for " + domain.name)
          } else if (send) {
            const bytes = plan.requests.reduce((n,r) => n + Buffer.byteLength(r.body), 0)
            if (charged + bytes > budget) stop("budget")
            const at = performance.now()
            const answer = await send(text, questions).catch(() => stop("provider or timeout"))
            batch = {digest, matches, ...answer, ms: elapsed(at)}
            charged += batch.unmetered ? bytes : batch.tokens
          } else {
            // Offline planning uses only the expected path, never reported as a live result.
            const scores = ids.map(id => (matches ? expected.some(p => p === id || p.startsWith(id + "-") ||
              id === "project-work" || id === "module-work") : questions[0]!.instructions.startsWith("Compatible")) ? .99 : .01)
            batch = {digest, matches, scores, requests: plan.requests.length, ms:0, tokens:0, unmetered:0}
          }
          batches.push(batch)
          return batch.scores.map(s => s ?? undefined)
        }, key, incremental)
      const ms = recorded?.ms ?? elapsed(start)
      const {decisions, observations, reply} = result
      const matched = decisions.filter(d => d.applicable).map(d => d.id).sort()
      const disclosed = observations.filter(o => o.disclosed).map(o => o.rule).sort()
      const passes = decisions.filter(d => d.verdict === "pass").map(d => d.id)
      const violations = decisions.filter(d => d.verdict === "violation").map(d => d.id)
      const missing = expected.filter(id => !matched.includes(id))
      const extra = matched.filter(id => !expected.includes(id))
      const skipped = expected.filter(id => !reached.has(id))
      const resolved = observations.some(o => o.resolves)
      const blocked = !!reply.block
      const repeated = batches.reduce((n,b) => n + (b.matches ? b.scores.length : 0), 0)
      const reused = incremental && prefix ? reached.size - repeated : 0
      const exact = !missing.length && !extra.length && !passes.length && !violations.length && !blocked && !resolved &&
        Bun.deepEquals(disclosed, prefix ? [] : expected)
      const row: Row = {index, arm, prefix, ms, batches, matched, disclosed, missing, extra, skipped, passes, violations,
        blocked, resolved, chars: reply.guidance?.length ?? 0, verdicts: sha(JSON.stringify(decisions)), reused, exact}
      if (recorded && !Bun.deepEquals(row, recorded)) throw Error("Replay mismatch for " + domain.name)
      data.rows.push(row)
    }
  }
  try {
    for (const pair of pairs) {
      for (const arm of study === "regression" || study === "controls" ? "E" : pair.order) await run(pair, arm as Arm)
      if (live) console.log("Recorded", pair.index + 1, "of", pairs.length, "pairs,", charged, "input tokens budgeted")
      await save()
    }
    data.finished = new Date().toISOString()
  } catch (e) {
    if (e !== halt) throw e
    if (saved?.stopped) data.stopped = saved.stopped
  }
  if (saved && (data.rows.length !== saved.rows.length || !!saved.finished !== !!data.finished)) throw Error("Extra or missing data")
  await save()
  return saved ?? data
}

if (import.meta.main) {
  const mode = Bun.argv[2] ?? "replay"
  if (mode !== "live" && mode !== "replay" && mode !== "plan") throw Error("Choose plan, live or replay")
  try {
    const data = await trial(mode,studyName(Bun.argv[3]))
    const batches = data.rows.flatMap(r => r.batches)
    console.log({mode, source: data.source, events: data.rows.length, requests: batches.reduce((n,b) => n + b.requests, 0),
      questions: batches.reduce((n,b) => n + b.scores.length, 0), stopped: data.stopped?.reason})
    if (data.stopped || mode === "plan" && !data.rows.every(r => r.exact)) process.exitCode = 1
  } catch (error) {
    if (mode !== "live") throw error
    console.error("Check the ledger, credential and Gemini availability. No fallback model was used.")
    process.exitCode = 1
  }
}
