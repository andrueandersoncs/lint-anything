// Same native transport as ../hooks/native.ts. Keep this
// installation between independent clients. No candidate files are supplied.
import assert from "node:assert/strict"
import { appendFileSync, readdirSync, writeFileSync } from "node:fs"
import { codexTrust } from "../../codex-fixture.ts"
import { project, pkg } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { withModel } from "../../../../session/model.ts"
import { hash, serialize } from "../../../../session/rules.ts"
import type { TraceEvent } from "../../../../timeline/trace-types.ts"
import { digest } from "../client.ts"
import { classify, files, installation, preview, schedule } from "./plan.ts"

type Project = Awaited<ReturnType<typeof project>>
const trace = (p: Project, code: string) =>
  p.run([
    process.execPath,
    "--no-env-file",
    "-e",
    'import {changeTrace,readTraces} from "./' + pkg + '/timeline/trace-store.ts";' + code
  ])

function observe(e: TraceEvent) {
  const tip = e.steps.find((s) => s.kind === "experience")
  const query = e.steps.find((s) => s.kind === "detector" && s.name === "experience")
  const guidance = e.reply?.guidance
  const onWire =
    guidance &&
    e.steps.some(
      (s) => s.kind === "host" && JSON.stringify(s.output ?? null).includes(JSON.stringify(guidance))
    )
  // A trial assignment alone doesn't prove the host received any advice.
  const advice =
    onWire && guidance?.split("\n").some((line) => hash(line) === tip?.digest) ? tip?.digest : undefined
  return {
    kind: e.kind,
    eligibility: Array.isArray(query?.nodes) ? query.nodes.map((n) => [n.id, n.score]) : undefined,
    rules: e.rules?.length,
    path: e.graph?.filter((n) => n.applicable && n.id.startsWith("exp-")).map((n) => n.id),
    node: tip?.node,
    arm: tip?.arm,
    outcome: tip?.outcome,
    stage: tip?.stage,
    emitted: onWire ? digest(guidance) : undefined,
    advice,
    sent: e.sent
  }
}

async function student(
  p: Project,
  bin: string,
  trust: string[],
  task: (typeof schedule)[number],
  seen: Set<string>
) {
  const { HOME, USER, PATH, SHELL, TMPDIR, CODEX_HOME } = process.env
  const started = performance.now()
  const child = Bun.spawn(
    [
      bin,
      "exec",
      "--ignore-user-config",
      "--no-subagents",
      "--json",
      "--sandbox",
      "read-only",
      "-c",
      'model_reasoning_effort="low"',
      ...trust,
      task.request
    ],
    {
      cwd: p.cwd,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "ignore",
      timeout: 120000,
      env: {
        HOME: p.home,
        USER,
        PATH: p.env.BUN_INSTALL + "/bin:" + PATH,
        SHELL,
        TMPDIR,
        CODEX_HOME: CODEX_HOME ?? HOME + "/.codex",
        BUN_INSTALL: p.env.BUN_INSTALL,
        LINT_ANYTHING_MODEL: model,
        LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT
      }
    }
  )
  const [status, out] = await Promise.all([child.exited, child.stdout.text()])
  const ms = Math.round(performance.now() - started)
  const calls: ReturnType<typeof classify>[] = []
  let session = "",
    answer = false,
    usage = null,
    markerAfter = 0
  for (const line of out.trim().split("\n").filter(Boolean)) {
    const { type, thread_id, item, usage: tokens } = JSON.parse(line)
    if (type === "thread.started" && thread_id) session = hash("codex:" + thread_id)
    if (type === "turn.completed")
      usage = {
        input: tokens.input_tokens,
        cached: tokens.cached_input_tokens,
        output: tokens.output_tokens
      }
    if (type !== "item.completed") continue
    if (item.type === "command_execution")
      calls.push(classify(task, item.command, item.exit_code, item.aggregated_output))
    if (
      item.type === "agent_message" &&
      item.phase === "commentary" &&
      item.text.trim() === "LESSON: surprise"
    )
      markerAfter = calls.length
    if (item.type === "agent_message" && (!item.phase || item.phase === "final_answer"))
      answer = item.text.trim() === task.answer
  }
  assert(session && !seen.has(session), "Expected a fresh Codex client")
  seen.add(session)
  const events: TraceEvent[] = JSON.parse(
    await trace(p, 'console.log(JSON.stringify(readTraces("' + session + '")))')
  )
  const prompt = events.find((e) => e.kind === "prompt")
  const stop = events.find((e) => e.kind === "stop")
  // Compare hook observations with the client's own command results. A
  // missing hook never inherits its status from this independent report.
  const pairs = calls.map((c, i) => {
    const request = events[2 + i * 2],
      result = events[3 + i * 2]
    return (
      request?.kind === "request" &&
      result?.kind === "result" &&
      !!request.event?.call &&
      request.event.call === result.event?.call &&
      result.event?.success === (c.code === 0)
    )
  })
  return {
    task: task.id,
    status,
    ms,
    usage,
    answer,
    calls,
    pairs,
    ...(preview && {
      markerAfter,
      requested: events.some((e) => e.kind === "result" && e.reply?.guidance?.includes("LESSON: surprise"))
    }),
    events: events.length,
    start: events[0]?.kind === "start",
    prompt: prompt && observe(prompt),
    stop: stop && observe(stop),
    blocked: events.some((e) => e.blocked),
    gaps: events.filter((e) => e.incomplete || e.skipped || e.modelErrors?.length).length,
    hookMs: Math.round(events.reduce((n, e) => n + e.ms, 0))
  }
}
export type Row = Awaited<ReturnType<typeof student>> & { batches: number; errors: number }

async function run(output: string, stock: boolean) {
  assert(
    process.env.LINT_ANYTHING_MODEL === model &&
      process.env.LINT_ANYTHING_ENDPOINT === url &&
      process.env.LINT_ANYTHING_API_KEY &&
      !process.env.LINT_ANYTHING_SECONDARY_MODEL
  )
  const { rules, fingerprint } = installation(stock)
  writeFileSync(output, JSON.stringify({ fingerprint, model }) + "\n", { flag: "wx" })
  let batches = 0,
    errors = 0
  const p = await project("codex", undefined, async (state, questions) => {
    batches++
    try {
      const scores = await withModel((ask) => ask(state, questions))
      if (scores.some((s) => s === undefined)) errors++
      return scores
    } catch {
      errors++
      return questions.map(() => undefined)
    }
  })
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.install()
    for (const r of rules) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
    // Check the exact installed files in the stock run. No experiment
    // router, saved candidate or manually edited starter can help here.
    if (stock) {
      const dir = ".lint-anything/session"
      const names = readdirSync(p.path(pkg + "/" + dir)).sort()
      assert(names.length && names.every((n) => !n.startsWith("exp-")))
      assert.deepEqual(readdirSync(p.path(dir)).sort(), names)
      for (const name of names) {
        const path = dir + "/" + name
        assert.equal(await Bun.file(p.path(path)).text(), await Bun.file(p.path(pkg + "/" + path)).text())
      }
    }
    for (const [name, body] of Object.entries(files)) await Bun.write(p.path(name), body)
    const bin = Bun.which("codex")!
    const trust = await codexTrust(bin, p.cwd, p.home + "/inspect")
    await trace(p, 'changeTrace({action:"capture",enabled:true,days:1})')
    const seen = new Set<string>()
    for (const task of schedule) {
      batches = errors = 0
      const row = await student(p, bin, trust, task, seen)
      appendFileSync(output, JSON.stringify({ ...row, batches, errors }) + "\n")
      console.log(
        task.id,
        row.prompt?.arm,
        row.stop?.outcome,
        row.stop?.stage,
        row.calls.map((c) => c.op),
        row.answer,
        row.gaps,
        errors
      )
      assert(row.status === 0 && row.prompt && batches > 0, "Missing live agent, prompt hook or decisions")
      assert.equal(await Bun.file(p.path("lab")).text(), files.lab)
    }
  } finally {
    await p.close()
  }
}

if (import.meta.main) {
  const stock = Bun.argv[3] === "--stock" || Bun.argv[3] === "--preview"
  const output = Bun.argv[stock ? 4 : 3]
  assert(
    Bun.argv[2] === "--live" && output && Bun.argv.length === (stock ? 5 : 4),
    "Pass --live [--stock|--preview] and an unused output path."
  )
  await run(output, stock)
}
