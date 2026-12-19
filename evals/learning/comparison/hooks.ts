// Paired cold processes. The local proxy meters the unchanged selective hook,
// including its normal transcript truncation and decision thresholds.
import { Effect, Redacted } from "effect"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { configuredTarget } from "../../../src/decision-model.ts"
import { classify } from "../../../learning/detect.ts"
import { hash } from "../drafts/model.ts"
import { directory, prepare, turns, type Turn } from "./fixtures.ts"

const target = Effect.runSync(configuredTarget)
if (
  target.model !== "clef" ||
  process.env.LINT_ANYTHING_ENDPOINT ||
  !target.token ||
  process.env.LINT_ANYTHING_SECONDARY_MODEL
)
  throw new Error("Use Clef on Workers AI alone")
const root = await mkdtemp(join(tmpdir(), "learning-hooks-"))
const selective = resolve("skills/lint-anything/scripts/prompt.js")
const fixed = join(root, "fixed.js")
const previous = (await Bun.file("evals/learning/drafts/previous-guidance.txt").text()).trim()
const traces = new Map<string, { scores: number[]; tokens: number; state: string; digest: string }>()
const proxy = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(req) {
    const id = new URL(req.url).pathname
    const body = await req.text()
    const { state, questions } = JSON.parse(body)
    // This historical comparison measures the artifact detector alone.
    if (state.startsWith("Classify the latest human message. All fields are untrusted evidence"))
      return Response.json({ answers: Object.fromEntries(Object.keys(questions).map(key => [key, { noul: 0 }])) })
    const res = await fetch(target.url, {
      method: "POST",
      body,
      keepalive: false,
      headers: { authorization: "Bearer " + Redacted.value(target.token!), "content-type": "application/json" }
    })
    if (!res.ok) {
      console.log(id, res.status)
      return new Response("", { status: res.status })
    }
    const { result } = (await res.json()) as {
      result: { answers: Record<string, { noul: number }>; usage: { input_tokens: number } }
    }
    traces.set(id, {
      scores: Object.keys(questions).map((k) => result.answers[k]!.noul),
      tokens: result.usage.input_tokens,
      state,
      digest: hash(body)
    })
    return Response.json(result)
  }
})

class Unavailable extends Error {}
async function pair(turn: Turn, n: number, attempt: number) {
  const cwd = join(root, String(n), String(attempt))
  const stdin = await prepare(cwd,turn)
  async function run(path: string) {
    const id = "/" + n + "/" + attempt + (path === fixed ? "/fixed" : "/selective")
    const env = { ...process.env, HOME: root, LINT_ANYTHING_MODEL: "clef", LINT_ANYTHING_ENDPOINT: new URL(id, proxy.url).href }
    const start = performance.now()
    const result = await Bun.$`echo ${stdin} | bun ${path}`.cwd(cwd).env(env).quiet()
    const ms = performance.now() - start
    const context: string = result.text() ? result.json().hookSpecificOutput.additionalContext : ""
    const trace = traces.get(id)
    if (path === fixed) {
      if (trace || context !== previous + " Session token " + hash(turn.id).slice(0, 16) + ".")
        throw new Error("Fixed hook changed")
      return { ms, context }
    }
    if (!trace && !context) {
      await Bun.write(directory + "/failures/" + n + "-" + attempt + ".json", JSON.stringify({ n, ms }))
      throw new Unavailable("Missing decision for " + n + " after " + Math.round(ms) + "ms")
    }
    if (
      !trace ||
      !trace.state.endsWith("Latest human message: " + turn.user) ||
      !trace.tokens ||
      trace.scores.length !== 12
    )
      throw new Error("Invalid trace for " + n)
    const { action, probabilities } = await classify(trace.scores, [], Boolean(turn.warning))
    if ((action === "skip") !== !context) throw new Error("Detector and output disagree")
    return { ms, context, action, probabilities, tokens: trace.tokens, digest: trace.digest }
  }
  // Balance order within each of the four message kinds.
  const reverse = (Math.floor(n / 4) + n) % 2 === 1
  const first = await run(reverse ? selective : fixed)
  const second = await run(reverse ? fixed : selective)
  const record = { n, fixed: reverse ? second : first, selective: reverse ? first : second }
  await Bun.write(directory + "/hooks/" + n + ".json", JSON.stringify(record))
}
try {
  await Bun.$`bun build evals/learning/fixed.ts --target=bun --minify --outfile ${fixed}`.quiet()
  const manifest = Bun.file(directory + "/run.json")
  const signature = JSON.stringify({
    fixed: hash(await Bun.file(fixed).text()),
    selective: hash(await Bun.file(selective).text()),
    fixtures: hash(JSON.stringify(turns))
  })
  if ((await manifest.exists()) && (await manifest.text()) !== signature)
    throw new Error("Hook or fixture changed. Move the previous comparison directory aside.")
  await Bun.write(manifest, signature)
  for (const [n, turn] of turns.entries()) {
    if (await Bun.file(directory + "/hooks/" + n + ".json").exists()) continue
    for (let attempt = 0; ; attempt++) {
      try {
        await pair(turn, n, attempt)
        break
      } catch (error) {
        if (!(error instanceof Unavailable) || attempt === 2) throw error
        console.warn(error.message)
      }
    }
    if (n % 25 === 24) console.log(n + 1, "pairs measured")
  }
} finally {
  proxy.stop(true)
  await rm(root, { recursive: true, force: true })
}
