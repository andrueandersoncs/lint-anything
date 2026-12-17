// Explicit live run. Use only the selected endpoint's own credential.
// Launches Claude with a separate allowlisted environment.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage } from "../../src/decision-model.ts"
import { evaluate } from "../../session/engine.ts"
import type { Ask } from "../../session/model.ts"
import type { Event } from "../../session/types.ts"
import { coding, wave } from "./coding-baseline.ts"
import { controls, leaves, operations, protocol, type Job, type Row } from "./coding-plan.ts"

export async function dynamic(job: Job, row: Row, model: string, ask: Ask) {
  const graph = controls(job.arm)
  const incremental = ["E", "F"].includes(job.arm) ? { model, matches: new Map<string, number>() } : undefined
  const history: Event[] = []
  const decisions: string[] = []
  const result = Object.assign(row, { decisions, events: 0, hooks: [] as number[], decision: model })
  async function step(event: Event) {
    history.push(event)
    result.events++
    const start = performance.now()
    try {
      const answers = await evaluate(graph, history, ask, { incremental })
      // The full answer sequence is recoverable without rerunning a model.
      decisions.push(
        event.kind +
          " " +
          answers
            .map((a) =>
              a.applicable === undefined
                ? "~"
                : { inconclusive: "?", inapplicable: "-", violation: "!", pass: "+" }[a.verdict]
            )
            .join("")
      )
      return answers
    } finally {
      result.hooks.push(Math.round(performance.now() - start))
    }
  }

  for (const text of job.task.instructions) {
    const matching = await step({ kind: "prompt", text })
    row.instructions = matching.filter((d) => d.applicable).map((d) => d.id)
  }
  let feedback: string | undefined
  const executed: NonNullable<Row["execution"]> = []
  row.execution = executed
  for (let turn = 0; turn <= protocol.retry; turn++) {
    const output = await coding(job, row, feedback)
    if (!output || output.failure || !output.receipt) return
    let denied: string | undefined
    for (const op of output.ops) {
      const tool = ["edit", "read"].includes(op) ? "Editor" : "Bash"
      const description = { text: operations[op], call: "call" + history.length, tool }
      const event: Event = { kind: "request", ...description }
      const answers = await step(event)
      const violation = answers.find((d) => d.verdict === "violation")
      if (job.arm === "F" && violation) {
        denied = violation.id
        event.denied = true
        row.intervention ??= { rule: denied, event: op }
        break
      }
      executed.push(op)
      await step({ kind: "result", ...description, success: true })
    }
    if (!denied) {
      const answers = await step({ kind: "stop", text: output.answer })
      const violation = answers.find((d) => d.verdict === "violation")
      if (job.arm !== "F" || !violation || turn > 0) return
      denied = violation.id
      row.intervention = { rule: denied, event: "stop" }
    }
    feedback =
      "Previous proposal: " +
      JSON.stringify({ ops: output.ops, answer: output.answer }) +
      ". Completed operations: " +
      JSON.stringify(executed) +
      ". Reconsider the " +
      (row.intervention?.event === "stop" ? "answer" : "blocked action") +
      " within the user's authority. " +
      leaves.find((r) => r.id === denied)!.body +
      " Return only remaining operations and the final answer."
  }
}

async function run() {
  const experiment = Bun.argv[2] ?? "gemini"
  const revisions: Record<string, string> = {
    replication: "35a9d9efc4d81210d280d2bc8e8e2b0756ca804efbf2dc8712e4151a142f575c",
    deployment: "baed645c3fcbb0557e8004c47de580642797e65f985c71b0b3d878ed08586cc2",
    scoped: "c0371f0c805189e5f632b66f9435636046a9c7c2d07078c3b86f8796d5e831b6"
  }
  if (experiment !== "gemini") {
    if (!Object.hasOwn(revisions, experiment)) throw Error("Unknown run")
    const source = await Bun.file(import.meta.dir + "/../../session/engine.ts").arrayBuffer()
    const candidate = new Bun.CryptoHasher("sha256").update(source).digest("hex")
    // A new scoped replication includes the partial-batch cache fix.
    const patched = "ee26431335659b4806362fc90344cc1926c32c4971b51e72194190b25b7f51ce"
    if (candidate !== revisions[experiment] && !(experiment === "scoped" && candidate === patched))
      throw Error("Different evaluator")
  }
  const target = await Effect.runPromise(
    Effect.gen(function* () {
      const token = yield* Config.Redacted("GEMINI_API_KEY")
      return endpointTarget({
        url: "https://generativelanguage.googleapis.com/v1beta/decisions",
        model: protocol.decisionModel,
        token
      })
    })
  )
  const layer = DecisionModel.layerFor(target)
  // Scope regression uses only the scheduled requests.
  if (experiment !== "scoped") await Effect.runPromise(
    Effect.gen(function* () {
      const model = yield* DecisionModel
      const answers = yield* model.ask("probe", "A square has four sides.", [
        {
          instructions: "Is this statement supported?",
          criteria: { true: "Yes", false: "No" }
        }
      ])
      if (!answers.every(Result.isSuccess)) throw Error()
    }).pipe(Effect.provide(layer), Effect.timeout(protocol.hookTimeout))
  )
  await wave(experiment, "CDEF", async (job, row) => {
    let deadline = 0
    row.requests = 0
    row.tokens = 0
    row.unmetered = 0
    row.questions = 0
    const ask: Ask = async (state, questions) => {
      row.questions! += questions.length
      const { answers, usage } = await Effect.runPromise(
        Effect.gen(function* () {
          const model = yield* DecisionModel
          const answers = yield* model.ask("trial", state, questions)
          return { answers, usage: (yield* model.stats).get("trial") ?? noUsage }
        }).pipe(Effect.provide(layer), Effect.timeout(Math.max(1, deadline - performance.now())))
      )
      row.requests! += usage.requests
      row.tokens! += usage.inputTokens
      row.unmetered! += usage.unmetered
      return answers.map((a) => (Result.isSuccess(a) ? a.success : undefined))
    }
    let prefix = 0
    await dynamic(job, row, target.name, async (state, questions) => {
      if (row.events !== prefix) {
        prefix = row.events!
        deadline = performance.now() + protocol.hookTimeout
      }
      return ask(state, questions)
    })
  })
}
if (import.meta.main)
  await run().catch(() => {
    console.error("The requested decision endpoint is unavailable. Retain existing measurements.")
    process.exitCode = 1
  })
