import assert from "node:assert/strict"
import { codexTrust } from "../../codex-fixture.ts"
import { project, pkg } from "../../hosts-project.ts"
import { withModel } from "../../../../session/model.ts"
import { serialize } from "../../../../session/rules.ts"
import { type TraceEvent } from "../../../../timeline/trace-types.ts"
import { digest, type Call, type Note } from "../client.ts"
import { type Task } from "../plan.ts"
import { prompt } from "./plan.ts"
import type { Rule } from "../../../../session/types.ts"

export type Job = { task: Task; arm: string; rules: Rule[]; summarizeReads?: boolean; isolated?: boolean }
export async function session({ task, arm, rules, summarizeReads, isolated }: Job, ephemeral = false) {
  const model = process.env.LINT_ANYTHING_MODEL
  assert(
    model === "gemini-decision-2" &&
      process.env.LINT_ANYTHING_ENDPOINT === "https://generativelanguage.googleapis.com/v1beta/decisions" &&
      !process.env.LINT_ANYTHING_SECONDARY_MODEL
  )
  // The parent runs the configured decision provider. No provider keys are handed to the student.
  let errors = 0,
    batches = 0
  // Record only the two synthetic match questions in the isolated study.
  const matches: { batch: number; instructions: string; state: string; bytes: number }[] = []
  const p = await project("codex", undefined, async (state, questions) => {
    batches++
    // The product now asks the compact question. For fresh reproductions
    // restore the original c340dbb suffix only in the legacy comparison.
    if (isolated && (arm === "prompt" || arm === "compact"))
      questions = questions.map((q) => {
        if (!q.instructions.startsWith("Match [exp-diagnose]")) return q
        assert(!/complete parent path|Guidance under consideration/.test(q.instructions))
        if (arm === "compact") return q
        const [parent, child] = rules
        assert(parent?.id === "exp-finding" && child?.id === "exp-diagnose")
        const scope = [{id:parent.id,match:parent.match}]
        return { ...q, instructions: q.instructions +
          ` Within at least one complete parent path from ${JSON.stringify(child.parents)} through ${JSON.stringify(scope)}.` +
          " Guidance under consideration: " + child.body }
      })
    if (isolated)
      for (const q of questions) {
        if (!q.instructions.startsWith("Match [exp-")) continue
        matches.push({
          batch: batches,
          instructions: q.instructions,
          state: digest(state),
          bytes: Buffer.byteLength(JSON.stringify(q))
        })
      }
    try {
      return await withModel((ask) => ask(state, questions))
    } catch {
      errors++
      return questions.map(() => undefined)
    }
  })
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    if (isolated) await p.setup()
    else await p.install()
    for (const r of rules) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
    for (const [name, content] of Object.entries(task.files)) await Bun.write(p.path(name), content)
    const bin = Bun.which("codex")!
    const trust = await codexTrust(bin, p.cwd, p.home + "/inspect")
    const trace = (js: string) =>
      p.run([
        process.execPath,
        "--no-env-file",
        "-e",
        'import {changeTrace,traceIndex,readTraces} from "./' + pkg + '/timeline/trace-store.ts";' + js
      ])
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    const request = prompt(task)
    const { HOME, USER, PATH, SHELL, TMPDIR, CODEX_HOME } = process.env
    const started = performance.now()
    const child = Bun.spawn(
      [
        bin,
        "exec",
        "--ignore-user-config",
        "--no-subagents",
        ...(ephemeral ? ["--ephemeral"] : []),
        "--json",
        "--sandbox",
        "read-only",
        "-c",
        'model_reasoning_effort="low"',
        ...trust,
        request
      ],
      {
        cwd: p.cwd,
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
        },
        stdout: "pipe",
        stderr: "pipe",
        stdin: "ignore",
        timeout: 120000
      }
    )
    const [status, out] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
    const ms = Math.round(performance.now() - started)
    const calls: Call[] = [],
      notes: Note[] = []
    let answer = "",
      usage = null
    for (const line of out.trim().split("\n").filter(Boolean)) {
      const { type, item, usage: tokens } = JSON.parse(line)
      if (type === "turn.completed")
        usage = { input: tokens.input_tokens, cached: tokens.cached_input_tokens, output: tokens.output_tokens }
      if (type !== "item.completed") continue
      if (item.type === "command_execution")
        calls.push({
          cmd: item.command.replace(/^\S+\/(?:zsh|bash|sh) -l?c (['"])(.+)\1$/s, "$2").replaceAll(p.cwd, "<fixture>"),
          code: item.exit_code,
          output: item.aggregated_output
            .trim()
            .replaceAll(p.cwd, "<fixture>")
            .slice(0, summarizeReads ? undefined : 1024)
        })
      if (item.type === "agent_message") {
        for (const text of item.text.split("\n")) if (/^LESSON:/i.test(text)) notes.push({ after: calls.length, text })
        if (item.phase === "final_answer" || !item.phase) answer = item.text.trim()
      }
    }
    const raw: TraceEvent[] = JSON.parse(
      await trace(
        "console.log(JSON.stringify([...new Set(traceIndex().events.map(e=>e.session))].flatMap(readTraces)))"
      )
    )
    const events = raw.map((e) => ({
      kind: e.kind,
      call: e.event?.call,
      op: e.event?.tool ? e.event.text : undefined,
      success: e.event?.success,
      rules: e.rules?.length,
      matched: e.matched,
      sent: e.sent,
      blocked: e.blocked,
      body: e.sessionReply?.guidance,
      emitted: e.sessionReply?.guidance
        ? e.steps.some(
            (s) =>
              s.kind === "host" &&
              JSON.stringify(s.output ?? null).includes(JSON.stringify(e.sessionReply!.guidance!).slice(1, -1))
          )
        : undefined,
      extra: e.reply?.guidance !== e.sessionReply?.guidance,
      gap: e.incomplete || e.skipped || e.modelErrors?.length || undefined,
      ms: e.ms,
      path: e.graph
        ?.filter((m) => m.id.startsWith("exp-") && (m.source === "asked" || m.source === "reused" || m.applicable))
        .map((m) => ({ id: m.id, source: m.source, p: m.score, yes: m.applicable }))
    }))
    const reads = summarizeReads
      ? task.evidence.map((text) => calls.some((c) => c.code === 0 && c.output.includes(text)))
      : undefined
    // Retain excerpt checks instead of directory listings and environment details.
    if (summarizeReads)
      for (const call of calls) {
        call.output = ""
        call.cmd = "read"
      }
    return {
      task: task.id,
      arm,
      matches: isolated ? matches : undefined,
      reads,
      ephemeral,
      input: digest([request, task.files, rules.map(serialize)]),
      model,
      batches,
      errors,
      status,
      ms,
      usage,
      calls,
      notes,
      answer,
      events
    }
  } finally {
    await p.close()
  }
}
