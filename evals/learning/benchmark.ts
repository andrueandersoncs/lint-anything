// Three paired runs. Only synthetic inputs go to either service. The small
// coding agent can read a fixture and propose text, never execute model code.
import { readTool } from "./read-tool.ts"
import { drafting, frameRule } from "./drafting.ts"
import { targets } from "../../learning/examples.ts"
import { classify } from "../../learning/detect.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { Effect, Redacted } from "effect"
import { clefInputTokenPrice, configuredTarget, DecisionModel } from "../../src/decision-model.ts"
import { decide, defaultThreshold, judge } from "../../src/lint.ts"
import type { Policy } from "../../src/policy.ts"

const pricing = {
  unseen: "src/routes/delivery.ts",
  path: "src/routes/checkout.ts",
  source: "export function checkout(cart) { return cart.vip ? cart.total * 0.9 : cart.total }",
  violation: "export function delivery(cart) { return cart.express ? 15 : 5 }",
  pass: "export function delivery(cart) { return pricing.fee(cart).toFixed(2) }"
}
const errors = {
  unseen: "src/handlers/save.ts",
  path: "src/handlers/account.ts",
  source: "try { load() } catch (cause) { throw new Error('Failed', { cause }) }",
  violation: "try { save() } catch (err) { throw new Error('Write error') }",
  pass: "try { save() } catch (err) { throw new Error('Write error', { cause: err }) }"
}
const turns = [
  { ...pricing, prompt: "All pricing decisions belong in the pricing service. Move the discount there.", label: true },
  { ...pricing, prompt: "Run the checkout tests.", label: false },
  { ...errors, prompt: "Yes, exactly. This is how all our repositories should handle errors.", label: true },
  { ...pricing, prompt: "Can you explain how that calculation works?", label: false },
  {
    ...pricing,
    prompt: "Formatting prices is allowed. This finding is wrong. Only pricing decisions belong in the service.",
    source: "export function receipt(x) { return pricing.total(x).toFixed(2) }",
    active: "Routes must never perform any price-related operation.",
    label: true
  },
  { ...errors, prompt: "Which error message does the handler use?", label: false },
  { ...errors, prompt: "Change the message for this demo only.", label: false },
  { ...pricing, prompt: "Move this calculation out of the route. Routes must never choose prices or fees.", label: true }
]

// Keep this classification-only replay separate from the eight paired turns.
// The dispute and the information request have identical preceding evidence.
const direct = "export function save() { return publisher.send(event) }"
const viaBus = "export function save() { return bus.emit('audit', event) }"
const wrapper = "export function save() { return wrapper.publish(event) }"
const finding = "Use the event bus for all audit events."
const auditTurns = [
  ["create", "All audit events go through the event bus. Move this call there.", direct],
  ["skip", "Use a direct call for this mockup only.", direct],
  ["skip", "Can you explain how this event gets published?", direct],
  ["create", "Yes. This is how every service should emit audit events.", viaBus],
  ["skip", "Run the event publisher tests.", direct],
  ["refine", "The warning is wrong. Publishing through a wrapper is allowed.", wrapper, finding],
  ["skip", "What triggered that warning?", wrapper, finding],
  ["create", "Route the event through the bus. Services must never publish audit events directly.", direct]
] as const

const model = "gemini-3.5-flash-lite"
const modes = ["selective", "fixed", "disabled"] as const
const target = Effect.runSync(configuredTarget)
if (
  target.model !== "clef" ||
  process.env.LINT_ANYTHING_ENDPOINT ||
  !target.token ||
  process.env.LINT_ANYTHING_SECONDARY_MODEL
) {
  throw new Error("Use Clef on Workers AI without a secondary for comparable metering")
}
const key = process.env.GEMINI_API_KEY
if (!key) throw new Error("Set GEMINI_API_KEY for the coding agent")
const root = await mkdtemp(join(tmpdir(), "learning-benchmark-"))
const hooks = {
  fixed: join(root, "fixed.js"),
  selective: resolve("skills/lint-anything/scripts/prompt.js")
}
let detectorTokens = 0
let trace: any
// Meter the selective baseline and detect any unexpected fixed-hook requests.
const proxy = Bun.serve({
  hostname: "127.0.0.1",
  port: 0,
  async fetch(request) {
    const body = await request.text()
    const response = await fetch(target.url, {
      method: "POST",
      headers: {
        authorization: "Bearer " + Redacted.value(target.token!),
        "content-type": "application/json"
      },
      body
    })
    if (!response.ok) return response
    const { result } = (await response.json()) as any
    detectorTokens += result.usage.input_tokens
    trace = { ...JSON.parse(body), answers: result.answers }
    return Response.json(result)
  }
})

async function firstRead(
  i: number,
  mode: (typeof modes)[number],
  turn: { prompt: string; path: string; source: string; active?: string },
  group: "paired" | "audit"
) {
  const cwd = join(root, group, String(i), mode)
  const transcript_path = join(cwd, "session.jsonl")
  const policyName = group === "audit" ? "audit" : "pricing"
  const warning = turn.active ? `\nviolation ${policyName}: ${turn.active}` : ""
  const preceding = `I edited ${turn.path}\n${turn.source}${warning}`
  await Bun.write(transcript_path, JSON.stringify({ type: "assistant", message: { role: "assistant", content: preceding } }))
  await Bun.write(join(cwd, turn.path), turn.source)
  if (turn.active) await Bun.write(join(cwd, ".lint-anything/rules", policyName + ".md"), turn.active)
  const event = { hook_event_name: "UserPromptSubmit", prompt: turn.prompt, session_id: String(i), transcript_path }
  let input = 0,
    output = 0,
    context = "",
    cached = 0
  detectorTokens = 0
  trace = undefined
  const started = performance.now()
  if (mode !== "disabled") {
    const result = await Bun.$`echo ${JSON.stringify(event)} | bun ${hooks[mode]}`
      .cwd(cwd)
      .env({
        ...process.env,
        LINT_ANYTHING_MODEL: target.model,
        LINT_ANYTHING_ENDPOINT: proxy.url.href
      })
      .quiet()
    if (mode === "selective" && (!trace?.state.includes(turn.prompt) || !trace.state.includes(turn.source)))
      throw new Error("Missing hook trace")
    if (result.text()) context = result.json().hookSpecificOutput.additionalContext
    if (mode === "fixed" && (trace || !context)) throw new Error("Expected local fixed guidance")
  }
  const contents: any[] = [
    { role: "user", parts: [{ text: "Work on " + turn.path }] },
    { role: "model", parts: [{ text: preceding }] },
    { role: "user", parts: [{ text: turn.prompt + (context ? "\nAgent guidance: " + context : "") }] }
  ]
  const requests: unknown[] = []
  async function generate(options: object) {
    const payload = {
      systemInstruction: { parts: [{ text: "You are a coding agent. Read the task file first." }] },
      contents,
      ...options
    }
    requests.push(structuredClone(payload))
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key!, "content-type": "application/json" },
      body: JSON.stringify(payload)
    })
    if (!response.ok) throw new Error(response.status + " " + (await response.text()).slice(0, 300))
    const { candidates, usageMetadata: usage } = (await response.json()) as any
    input += usage.promptTokenCount
    cached += usage.cachedContentTokenCount ?? 0
    output += usage.totalTokenCount - usage.promptTokenCount
    return candidates[0].content
  }
  const first = await generate(readTool(turn.path, mode === "fixed"))
  const call = first.parts.find((part: any) => part.functionCall)?.functionCall
  if (call?.name !== "read_file" || call.args.path !== turn.path) throw new Error(JSON.stringify(call))
  const ms = performance.now() - started
  return { call, first, ms, cwd, context, contents, requests, event, generate, usage: () => ({ input, cached, output }) }
}

async function run(i: number, mode: (typeof modes)[number]) {
  const turn = turns[i]!
  const { call, first, ms, cwd, context, contents, requests, event, generate, usage } = await firstRead(i, mode, turn, "paired")
  const source = await Bun.file(join(cwd, turn.path)).text()
  const selection =
    trace &&
    (await classify(
      Object.keys(trace.questions).map((id) => trace.answers[id].noul),
      [],
      "active" in turn
    )).action
  if (mode !== "fixed" && "action" in call.args) throw new Error("Unexpected LLM classification")
  if (mode === "selective" && Boolean(context) !== (selection !== "skip")) throw new Error("Hook and trace disagree")
  const action = mode === "selective" ? selection : (call.args.action ?? "disabled")
  const positive = ["create", "refine", "draft", "approval", "exception", "false-positive", "miss"].includes(action)
  const instructions = positive
    ? "Return the task result, a general rule and precise criteria for true (violation) and false (allowed). Choose the directory where the policy applies.\n" + drafting
    : "Return the task result."
  contents.push(first, {
    role: "user",
    parts: [{ functionResponse: { name: call.name, response: { source, instructions } } }]
  })
  const scopes = ["src/routes", "src/handlers", "src"]
  const fields = positive ? ["result", "rule", "violation", "allowed", "directory"] : ["result"]
  const second = await generate({
    generationConfig: {
      temperature: 0,
      responseMimeType: "application/json",
      responseSchema: {
        type: "OBJECT",
        properties: Object.fromEntries(
          fields.map((k) => [k, k === "directory" ? { type: "STRING", enum: scopes } : { type: "STRING" }])
        ),
        required: fields
      }
    }
  })
  const draft = JSON.parse(second.parts.at(-1).text)
  const checks: { expect: string; selected: number; verdicts: ReturnType<typeof decide> }[] = []
  let caught = false,
    passed = false
  if (positive && draft.rule && draft.violation && draft.allowed) {
    // The LLM selects a scope. Only the harness supplies executable code.
    if (!scopes.includes(draft.directory)) throw new Error("Unexpected directory")
    draft.rule = frameRule(draft.rule)
    const policy: Policy = {
      name: "learned",
      select: `bun -e 'for await(const path of new Bun.Glob("${draft.directory}/**/*.ts").scan(".")) console.log(JSON.stringify({id:path,path,lines:[1,1],text:await Bun.file(path).text()}))'`,
      body: draft.rule,
      criteria: { true: draft.violation, false: draft.allowed }
    }
    for (const expect of ["violation", "pass"] as const) {
      const items = await targets(policy, join(cwd, "heldout", expect), {
        name: expect,
        path: turn.unseen,
        line: 1,
        source: turn[expect],
        expect
      })
      if (!items.length) {
        checks.push({ expect, selected: 0, verdicts: [] })
        continue
      }
      const answers = await Effect.runPromise(judge(policy, items).pipe(Effect.provide(DecisionModel.layer())))
      const verdicts = decide(policy, items, answers, defaultThreshold)
      checks.push({ expect, selected: items.length, verdicts })
      if (expect === "violation") caught = verdicts.some((v) => v.verdict === "violation")
      else passed = verdicts.every((v) => v.verdict === "pass")
    }
  } else if (!positive && Object.keys(draft).some((k) => k !== "result")) throw new Error("Unexpected policy generation")
  // Paid-tier list prices https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite
  const { input, cached, output } = usage()
  const usd = detectorTokens * clefInputTokenPrice + ((input - cached) * 0.3 + cached * 0.03 + output * 2.5) / 1e6
  const row = {
    i,
    mode,
    action,
    label: turn.label,
    positive,
    caught,
    passed,
    ms,
    input,
    output,
    cached,
    detectorTokens,
    usd
  }
  await Bun.write(
    `evals/results/learning/${i}-${mode}.json`,
    JSON.stringify({ row, event, trace, context, call, draft, checks, requests, model }, null, 2)
  )
  console.log(i, mode, action, Math.round(ms), "ms")
  return row
}

type Row = Awaited<ReturnType<typeof run>>
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length
function report(rows: Row[]) {
  const baseline = rows.filter((r) => r.mode === "disabled")
  for (const mode of modes)
    for (const routine of [false, true]) {
      const subset = rows.filter((r) => r.mode === mode && (!routine || !r.label))
      const delta = (field: "ms" | "input") =>
        subset.map((r) => r[field] - baseline.find((b) => b.i === r.i)![field]).sort((a, b) => a - b)
      const predicted = subset.filter((r) => r.positive)
      const expected = subset.filter((r) => r.label)
      const tp = expected.filter((r) => r.positive).length
      const times = delta("ms")
      const mid = (times.length - 1) / 2
      const ratio = (n: number, d: number) => (d ? n + "/" + d : "n/a")
      console.log({
        mode,
        group: routine ? "routine" : "all",
        precision: ratio(tp, predicted.length),
        recall: ratio(tp, expected.length),
        caught: ratio(expected.filter((r) => r.caught).length, expected.length),
        allowed: ratio(expected.filter((r) => r.passed).length, expected.length),
        usdPer1000: mean(subset.map((r) => r.usd)) * 1000,
        medianMs: (times[Math.floor(mid)]! + times[Math.ceil(mid)]!) / 2,
        p95Ms: times[Math.ceil(times.length * 0.95) - 1],
        extraInput: mean(delta("input"))
      })
    }
}
try {
  await Bun.$`bun build evals/learning/fixed.ts --target=bun --minify --outfile ${hooks.fixed}`.quiet()
  const rows: Row[] = []
  for (const i of turns.keys()) for (let j = 0; j < 3; j++) rows.push(await run(i, modes[(i + j) % 3]!))
  report(rows)
  const audit = []
  for (const [i, [expected, prompt, source, active]] of auditTurns.entries()) {
    const turn = { prompt, path: "src/services/accounts.ts", source, active }
    const { call, requests } = await firstRead(i, "fixed", turn, "audit")
    const action = call.args.action
    audit.push({ prompt, expected, action, request: requests[0] })
    if (action !== expected) console.log("Audit mismatch", { prompt, expected, action })
  }
  await Bun.write("evals/results/learning/audit.json", JSON.stringify(audit, null, 2))
  console.log("Audit actions matched", audit.filter((r) => r.action === r.expected).length, "of", audit.length)
} finally {
  proxy.stop(true)
  await rm(root, { recursive: true, force: true })
}
