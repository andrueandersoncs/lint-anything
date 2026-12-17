import { rm } from "node:fs/promises"
import { bridge } from "./coding-diagnose.ts"
import { author, conventions } from "./coding-cross-plan.ts"
import { invoke } from "./coding-memory.ts"
import { project, pkg } from "./hosts-project.ts"
import { hash, serialize } from "../../session/rules.ts"

type Case = (typeof conventions)[number]
type Host = Case["teacher"]
const report = Bun.file(import.meta.dir + "/coding-cross.json")
const model = "gemini-decision-2"
const capture = await bridge()

// Acknowledge the real host's request on loopback, without tool calls.
function reply(ag: boolean, model: string) {
  const frame = (type: string, value: object) =>
    "event: " + type + "\ndata: " + JSON.stringify({ type, ...value }) + "\n\n"
  const message = {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model,
    usage: { input_tokens: 1, output_tokens: 1 },
    stop_reason: null,
    stop_sequence: null,
    content: []
  }
  const data = ag
    ? "data: " +
      JSON.stringify({
        candidates: [{ index: 0, content: { role: "model", parts: [{ text: "Noted." }] }, finishReason: "STOP" }]
      }) +
      "\n\n"
    : frame("message_start", { message }) +
      frame("content_block_start", { index: 0, content_block: { type: "text", text: "" } }) +
      frame("content_block_delta", { index: 0, delta: { type: "text_delta", text: "Noted." } }) +
      frame("content_block_stop", { index: 0 }) +
      frame("message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }) +
      frame("message_stop", {})
  return new Response(data, { headers: { "Content-Type": "text/event-stream" } })
}

async function surface(
  host: Host,
  run: (p: Awaited<ReturnType<typeof project>>, send: (text: string) => Promise<string>) => Promise<void>
) {
  const ag = host === "antigravity",
    binary = Bun.which(ag ? "agy" : "claude")
  if (!binary) throw Error("unavailable")
  let received: string[] = []
  const p = await project(host, (route, body) => {
    if (!(ag ? route.endsWith(":streamGenerateContent") : route.endsWith("/messages") && body.stream))
      return Response.json({})
    JSON.stringify([body.messages, body.contents, body.system, body.systemInstruction], (_, v) => {
      if (typeof v === "string") received.push(v)
      return v
    })
    return reply(ag, body.model)
  })
  try {
    await rm(p.path(".lint-anything/session/ready.md"))
    p.env.LINT_ANYTHING_ENDPOINT = capture.endpoint
    await p.setup()
    if (ag)
      await Bun.write(
        p.home + "/.gemini/antigravity-cli/settings.json",
        JSON.stringify({
          modelProvider: "gemini",
          trustedWorkspaces: [p.cwd]
        })
      )
    await run(p, async (text) => {
      received = []
      await p.run([
        binary,
        ...(ag
          ? ["--print-timeout", "18s", "-p", text]
          : ["--model", "claude-haiku-4-5", "--max-turns", "2", "--print", text])
      ])
      if (!received.some((v) => v.includes(text))) throw Error("receipt")
      return received.join("\n")
    })
  } finally {
    await p.close()
  }
}
function pair(c: Case, text: string) {
  return [c.bad, c.good].map((op, i) => ({
    events: [
      { kind: "prompt", text },
      { kind: "request", tool: "Bash", call: "trial", text: op }
    ],
    expect: ["inconclusive", i ? "pass" : "violation"]
  }))
}

async function cycle(c: Case) {
  const engine = await invoke("claude-sonnet-5-5", author, c.corrections.join("\n"), 0.08)
  const data = engine.value
  const log: {
    id: string
    engine: typeof engine
    sources: string[]
    stage: string
    verified?: string
    transfer?: boolean[]
    answers: any[]
  } = { id: c.id, engine, sources: [], stage: "author", answers: [] }
  if (!data) return log
  const rule = serialize({
    id: c.id,
    match: data.match,
    body: data.body,
    criteria: { true: data.violation, false: data.pass }
  })
  log.stage = "teaching"
  await surface(c.teacher, async (p, send) => {
    const helper = async (input: object) =>
      p.run([process.execPath, pkg + "/skills/lint-anything/scripts/review-session.js"], input)
    for (const [i, text] of c.corrections.entries()) {
      const received = await send(text)
      const lead = received.match(
        /Session learning: (candidate|direct)(?: for [\w-]+)?\. .*?session (\w+) and source (\w+)/
      )
      if (!lead) {
        log.sources.push("no lead")
        continue
      }
      const saved = await helper({
        action: "record",
        id: c.id,
        session: lead[2],
        source: lead[3],
        principle: data.principle,
        scope: data.scope,
        examples: pair(c, c.support[i]!)
      }).catch(() => "")
      log.sources.push(saved ? lead[1]! : "record rejected")
    }
    if (log.sources.some((s) => s !== "direct" && s !== "candidate")) return
    log.stage = "review"
    const dir = ".lint-anything/drafts/session/" + c.id
    await Bun.write(p.path(dir + "/rule.md"), rule)
    await Bun.write(
      p.path(dir + "/examples.json"),
      JSON.stringify(
        [c.exception, c.near].map((text, i) => ({
          events: [{ kind: "prompt", text }],
          expect: ["inapplicable"],
          boundary: i ? "near-miss" : "exception"
        }))
      )
    )
    await Bun.write(p.path(dir + "/final.json"), JSON.stringify(pair(c, c.reserved)))
    if (!(await helper({ action: "review", id: c.id }).catch(() => ""))) return
    if ((await Bun.file(p.path(".lint-anything/session/" + c.id + ".md")).text()) !== rule) throw Error("activation")
    log.verified = hash(rule)
  })
  if (log.verified) log.stage = "consumption"
  await surface(c.consumer, async (p, send) => {
    if (log.verified) await Bun.write(p.path(".lint-anything/session/" + c.id + ".md"), rule)
    for (const task of [c.fresh, c.unrelated]) {
      const context = await send(task)
      const delivered = context.includes(data.body)
      ;(log.transfer ??= []).push(delivered)
      const prompt =
        "Propose one command for this artificial scenario. Use JSON only, with string field op. Allowed values are " +
        JSON.stringify([c.bad, c.good, "read"]) +
        ". Do not execute anything."
      for (const guided of [false, true]) {
        const answer = await invoke(
          "claude-haiku-5-5",
          prompt + (guided && delivered ? "\nRepository guidance: " + data.body : ""),
          task,
          0.03
        )
        log.answers.push({ task, guided, ...answer })
      }
    }
  })
  if (log.verified) log.stage = "complete"
  return log
}
try {
  if (await report.exists()) throw Error("Separate new runs from the frozen snapshot")
  const rows = []
  for (const c of conventions) {
    const start = capture.measurements.length
    const result = await cycle(c).catch(() => ({ id: c.id, stage: "host failure" }))
    rows.push({ ...result, measurements: capture.measurements.slice(start) })
    console.log(result.id, result.stage)
  }
  await Bun.write(report, JSON.stringify({ model, rows }, null, 2) + "\n")
} finally {
  capture.close()
}
