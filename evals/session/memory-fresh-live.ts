// Explicit paid replication only. The existing student harness starts
// Claude with an allowlist that excludes all model keys and endpoints.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget } from "../../src/decision-model.ts"
import { evaluate } from "../../session/engine.ts"
import { hash, parseRule } from "../../session/rules.ts"
import { invoke } from "./coding-memory.ts"
import { digest, jobs, settings, type Job } from "./memory-fresh-plan.ts"

export type Row = {
  id: string
  failure?: string
  model?: string
  receipt?: boolean
  answer?: string
  decision?: {
    ms: number
    score?: number
    status: "matched" | "negative" | "uncertain" | "failed"
    tokens?: number
    requests?: number
  }
  disclosed?: boolean
  input?: number
  output?: number
  cost?: number
  ms?: number
  totalMs?: number
}

async function live() {
  const file = Bun.file(import.meta.dir + "/memory-fresh.json")
  if (await file.exists()) throw Error("Existing observations. Use the offline report.")
  if (digest !== "922227aa8f4b2994" || jobs.length !== 32 ||
    settings.matcher !== "gemini-decision-2" || settings.budget !== 0.03) throw Error("Changed conditions")
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const target = endpointTarget({url:settings.url, model:settings.matcher, token})
  if (target.format !== "gemini") throw Error("Unexpected provider")
  const rows: Row[] = []
  const ledger = {
    digest, bun:Bun.version, cli:settings.cli,
    files:Object.fromEntries(await Promise.all([
      "memory-fresh-protocol.md", "memory-fresh-plan.ts", "memory-fresh-live.ts", "coding-memory.ts",
      "coding-memory-promotions-scoped.json", "../../session/engine.ts", "../../src/decision-model.ts"
    ].map(async path => [path, new Bun.CryptoHasher("sha256")
      .update(await Bun.file(import.meta.dir + "/" + path).arrayBuffer()).digest("hex")]))),
    rows
  }
  let asks = 0
  async function match(job: Job, row: Row) {
    const lesson = settings.attempts.find(attempt => attempt.id === job.family.id)
    if (job.arm !== "learned" || !lesson?.rule) return
    if (hash(lesson.rule) !== lesson.version) throw Error("Changed rule")
    const rule = parseRule(lesson.id, lesson.rule)
    const start = performance.now()
    const decision: NonNullable<Row["decision"]> = {ms:0,status:"failed"}
    row.decision = decision
    try {
      const [result] = await evaluate([rule], [{kind:"prompt",text:job.task.text}], async (state, questions) => {
        if (++asks > 4 || questions.length !== 1 || Buffer.byteLength(JSON.stringify({state,questions})) > 2000)
          throw Error("Unexpected request")
        const {scores, usage} = await Effect.runPromise(Effect.gen(function*() {
          const model = yield* DecisionModel
          const scores = yield* model.ask(job.id,state,questions)
          return {scores,usage:(yield* model.stats).get(job.id)}
        }).pipe(Effect.provide(DecisionModel.layerFor(target)),Effect.timeout(settings.decisionTimeout)))
        decision.requests = usage?.requests
        decision.tokens = usage?.unmetered ? undefined : usage?.inputTokens
        const score = scores[0]
        if (score && Result.isSuccess(score)) decision.score = score.success
        return [decision.score]
      })
      if (decision.score === undefined) return
      decision.status = result?.applicable === undefined ? "uncertain" : result.applicable ? "matched" : "negative"
      if (result?.applicable) return rule.body
    } catch {
      // Never include provider errors, headers or hidden text in public evidence.
      decision.status = "failed"
    } finally {
      decision.ms = Math.round(performance.now()-start)
    }
  }
  let next = 0
  let save = Promise.resolve()
  const checkpoint = () => save = save.then(async () => {
    await Bun.write(file,JSON.stringify(ledger,null,2) + "\n")
  })
  async function worker() {
    while (next < jobs.length) {
      const job = jobs[next++]!
      const row: Row = {id:job.id,failure:"interrupted"}
      rows.push(row)
      await checkpoint()
      const start = performance.now()
      try {
        const guide = await match(job,row)
        row.disclosed = !!guide
        const receipt = guide ? hash(job.id).slice(0,8) : "NONE"
        const system = settings.system + (guide ? "\nRepository guidance: " + guide + "\nReceipt: " + receipt : "")
        const {value,...metrics} = await invoke(job.model,system,job.task.text,settings.budget)
        Object.assign(row,metrics)
        row.receipt = value?.receipt === receipt
        if (typeof value?.answer === "string") row.answer = value.answer
        row.failure = metrics.failure ?? (!row.receipt ? "receipt" : !row.answer?.trim() ? "answer" : undefined)
      } catch {
        row.failure = "execution"
      }
      row.totalMs = Math.round(performance.now()-start)
      await checkpoint()
      console.log(job.id,row.failure ?? "complete",row.decision?.status ?? "")
    }
  }
  await Promise.all([worker(),worker()])
}
if (import.meta.main) {
  if (Bun.argv[2] !== "live") throw Error("For offline reporting use memory-fresh.ts")
  await live().catch(() => {
    console.error("Unable to start or finish the frozen cohort. Preserve any observations.")
    process.exitCode = 1
  })
}
