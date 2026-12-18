// AC 0.1, 1.3 & 6.2 · Exercise real HTTP, selector processes, cache, retries
// and cancellation on loopback. The scores and credential markers are synthetic.
// bun --no-env-file evals/session/provider-traces.ts
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Redacted, Result } from "effect"
import { DecisionModel, endpointTarget, type Question } from "../../src/decision-model.ts"
import { select } from "../../src/lint.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import { withTrace } from "../../src/trace-scope.ts"

const cache = await mkdtemp(join(tmpdir(), "trace-transport-"))
const auth = "marker-private-credential", endpoint = "marker-private-endpoint", body = "marker-error-body"
const deliveries: { digest: string; status: number }[] = []
let retry = true
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const input = await req.text()
    const digest = new Bun.CryptoHasher("sha256").update(input).digest("hex")
    const respond = (data: unknown, status = 200) => {
      deliveries.push({ digest, status })
      return Response.json(data, { status })
    }
    if (req.headers.get("authorization") !== "Bearer " + auth) return respond(body, 403)
    const { model, questions } = JSON.parse(input)
    if (model === "decline") return respond({ answers: [{ type: "refusal", name: "i0" }] })
    if (model === "deny") return respond(body, 403)
    if (model === "missing") return respond({ answers: {} })
    if (model === "retry" && retry) {
      retry = false
      return respond(body, 503)
    }
    if (model === "timeout") {
      deliveries.push({ digest, status: 0 })
      await Bun.sleep(500)
      return new Response(null)
    }
    const answers = Object.fromEntries(Object.keys(questions).map(id => [id, {
      noul: model === "secondary" ? 0.88 : questions[id].instructions === "uncertain" ? 0.5 : 0.96
    }]))
    return respond({ answers, usage: { input_tokens: Object.keys(answers).length * 13 } })
  }
})
const target = (model: string) => endpointTarget({ model,
  url: server.url.origin + "/" + endpoint + (model === "decline" ? "/decisions" : ""),
  token: Redacted.make(auth) })
const traces: ModelTrace[] = []
const criteria = { true: "Yes", false: "No" }
const question = (instructions: string) => ({ instructions, criteria })
async function run(source: string, model: string, questions: Question[]) {
  const layer = model === "cascade"
    ? DecisionModel.cascadeLayer(target("primary"), target("secondary"), cache)
    : DecisionModel.layerFor(target(model), cache)
  const task = Effect.gen(function*() {
    const api = yield* DecisionModel
    const answers = yield* api.ask(source, "shared", questions)
    return answers.map(a => Result.isSuccess(a) ? a.success : null)
  }).pipe(Effect.provide(layer))
  const received: ModelTrace[] = []
  const actual = await withTrace((kind, step) => {
    if (kind === "model") received.push(step as ModelTrace)
  }, () => Effect.runPromise(Effect.result(model === "timeout" ? task.pipe(Effect.timeout(150)) : task)))
  const trace = received[0]
  if (received.length !== 1 || !trace || trace.source !== source) throw Error("Missing or mixed trace " + source)
  if (Result.isSuccess(actual) ? !Bun.deepEquals(actual.success, trace.scores) : trace.status === "ok")
    throw Error("Returned scores/status disagree for " + source)
  traces.push(trace)
  return trace
}

try {
  const cold = Array.from({length: 67}, (_, i) => question(i === 3 ? "uncertain" : "case " + i))
  const split = await run("split", "cascade", [...cold, cold[3]!, question("x".repeat(65000))])
  const warm = await run("warm", "cascade", [...cold.slice(0, 6), question("another")])
  const cached = await run("cached", "cascade", cold.slice(0, 6))
  const [retryTrace, declined, denied, missing, timeout] = await Promise.all(
    (["retry", "decline", "deny", "missing", "timeout"] as const).map(name => run(name, name, [question(name)])))
  const selectors: object[] = []
  for (const command of ["true", "exit 2"]) {
    await withTrace((kind, step) => {
      if (kind === "selector") selectors.push(step)
    }, () => Effect.runPromise(Effect.result(select({ name: "sample", select: command, body: "example", criteria }, cache))))
  }
  const requests = traces.flatMap(t => t.providers.flatMap(p => p.requests))
  const attempts = requests.flatMap(r => r.attempts.map(a => ({ digest: r.digest, status: a.status ?? 0 })))
  const pack = (list: typeof deliveries) => list.map(i => i.digest + ":" + i.status).sort()
  const observations = {
    splitBatches: split.providers[0]?.requests.map(r => r.indices.length),
    deduplicated: split.providers[0]?.duplicates,
    escalated: split.providers[1]?.indices,
    combined: [split.scores[3], split.scores[67]],
    oversized: split.errors[68],
    cacheHits: warm.providers[0]?.cached.length,
    warmPadding: warm.providers[0]?.requests[0]?.padding.length,
    allCached: cached.providers.every(p => !p.requests.length),
    retries: retryTrace?.providers[0]?.requests[0]?.attempts.map(a => a.status),
    refusal: declined?.errors[0],
    denied: denied?.status,
    absentAnswer: missing?.providers[0]?.requests[0]?.errors[0],
    cancellation: timeout?.status,
    attemptsMatchServer: Bun.deepEquals(pack(deliveries), pack(attempts)),
    privateMarkers: [auth,endpoint,body].filter(v => JSON.stringify(traces).includes(v)).length,
    selectors: selectors.map(s => (s as { status: string }).status)
  }
  if (!Bun.deepEquals(observations, {
    splitBatches: [64,3], deduplicated: [[67,3]], escalated:[3,67], combined:[0.69,0.69],
    oversized:"RequestTooLarge", cacheHits:6, warmPadding:4, allCached:true,
    retries:[503,200], refusal:"Declined", denied:"failed", absentAnswer:"missing",
    cancellation:"interrupted", attemptsMatchServer:true, privateMarkers:0, selectors:["ok","error"]
  })) throw Error(JSON.stringify(observations))
  console.log(JSON.stringify({ bun: Bun.version, asks: traces.length, requests: requests.length,
    attempts: attempts.length, ...observations },null,2))
} finally {
  server.stop(true)
  await rm(cache, {recursive:true,force:true})
}
