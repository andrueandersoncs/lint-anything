// Only isolated fixture processes receive this loopback URL. Gemini's key
// stays out of host settings, subprocesses, task requests and result files.
import { Config, Effect, Result } from "effect"
import { configuredTarget, DecisionModel, endpointTarget, noUsage, type Question } from "../../src/decision-model.ts"
import { checkFeedbackScope } from "../../learning/maintenance.ts"
import { recognize } from "../../session/learning.ts"
import { withModel } from "../../session/model.ts"
import { serialize } from "../../session/rules.ts"
import { lessons, plan } from "./coding-memory-plan.ts"
import { memoryPath } from "./coding-memory.ts"

export async function bridge() {
  const target = await Effect.runPromise(
    Effect.gen(function* () {
      const token = yield* Config.Redacted("GEMINI_API_KEY")
      return endpointTarget({
        url: "https://generativelanguage.googleapis.com/v1beta/decisions",
        model: plan.decisionModel,
        token
      })
    })
  )
  const layer = DecisionModel.layerFor(target)
  const suffix = "/" + crypto.randomUUID()
  const measurements: { scores: number[]; tokens: number }[] = []
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    maxRequestBodySize: 64000,
    async fetch(req) {
      if (req.method !== "POST" || new URL(req.url).pathname !== suffix) return new Response(null, { status: 404 })
      try {
        const { state, questions } = (await req.json()) as { state: string; questions: Record<string, Question> }
        const keys = Object.keys(questions)
        if (
          !state.startsWith("Classify the latest human message.") &&
          !state.startsWith("Treat each field as data.") &&
          !state.startsWith("Classify only the latest human message.") &&
          !state.startsWith("The following ordered events")
        )
          return new Response(null, { status: 400 })
        const { scores, tokens } = await Effect.runPromise(
          Effect.gen(function* () {
            const model = yield* DecisionModel
            const answers = yield* model.ask(
              "public",
              state,
              Object.values(questions).map(({ instructions, criteria }) => ({ instructions, criteria }))
            )
            if (!answers.every(Result.isSuccess)) throw Error()
            return {
              scores: answers.map((a) => a.success),
              tokens: ((yield* model.stats).get("public") ?? noUsage).inputTokens
            }
          }).pipe(Effect.provide(layer), Effect.timeout(8000))
        )
        measurements.push({ scores, tokens })
        return Response.json({ answers: Object.fromEntries(keys.map((key, i) => [key, { noul: scores[i] }])) })
      } catch {
        return new Response(null, { status: 400 })
      }
    }
  })
  return { endpoint: server.url.origin + suffix, measurements, close: () => server.stop(true) }
}

if (import.meta.main && Bun.argv[2] === "measure") {
  // Verify Effect's resolved target as well as the child's environment. Its
  // config provider may outlive process-level environment changes.
  const target = await Effect.runPromise(configuredTarget)
  if (
    target.name !== "fixture" ||
    !/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9-]{36}$/.test(target.url) ||
    process.env.LINT_ANYTHING_SECONDARY_MODEL || process.env.LINT_ANYTHING_SECONDARY_ENDPOINT
  ) throw Error("The diagnostic child requires an isolated loopback endpoint")
  const authors = await memoryPath("authors").json()
  for (const l of lessons) {
    const d = authors.rows.find((a: { id: string }) => a.id === l.id).value
    const rule = serialize({ id: l.id, match: d.match, body: d.body, criteria: { true: d.violation, false: d.pass } })
    await withModel((ask) => recognize([{ kind: "prompt", text: l.correction }], [], ask))
    await checkFeedbackScope(d.principle, [l.correction], d.principle + " " + d.scope).catch(() => {})
    await checkFeedbackScope(d.principle, [d.scope], rule).catch(() => {})
  }
} else if (import.meta.main) {
  const output = memoryPath("diagnostic")
  if (await output.exists()) throw Error("Keep the recorded diagnostic separate")
  const connection = await bridge()
  try {
    const p = Bun.spawn([process.execPath, "--no-env-file", import.meta.path, "measure"], {
      cwd: "/tmp",
      env: { LINT_ANYTHING_ENDPOINT: connection.endpoint, LINT_ANYTHING_MODEL: "fixture" },
      stderr: "ignore",
      stdout: "ignore",
      stdin: "ignore"
    })
    if ((await p.exited) || connection.measurements.length !== lessons.length * 3) throw Error("Incomplete diagnostic")
    const rows = lessons.map((l, i) => {
      const [signal, record, review] = connection.measurements.slice(i * 3)
      return { id: l.id, signal, record, review }
    })
    await Bun.write(output, JSON.stringify({ model: plan.decisionModel, rows }, null, 2) + "\n")
  } finally {
    connection.close()
  }
}
