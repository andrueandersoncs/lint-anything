// Packed hooks in a private, disposable checkout. Scripted provider.
import assert from "node:assert/strict"
import { hash, serialize } from "../../../session/rules.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"
import { project, pkg } from "../hosts-project.ts"
import { node } from "../contextual-fixture.ts"

const p = await project("codex", undefined, async (state, questions) =>
  questions.map(({ instructions: q }) => {
    if (q.startsWith("Live restriction:")) return state.includes("without retention") ? 0.99 : 0.01
    if (q.startsWith("Does the user request obtaining")) return state.includes("discussion") ? 0.01 : 0.99
    if (q.startsWith("Match [local]")) return 0.99
    if (q.startsWith("Match [measure]")) return state.includes("count") ? 0.99 : 0.01
    return 0.01
  })
)
try {
  await p.install()
  const script = p.path("meter.js")
  await Bun.write(script, "// local measurement tool")
  for (const rule of [
    node("local", "Run a local script.", "prompt"),
    node("measure", "Obtain a count.", "prompt", ["local"])
  ])
    await Bun.write(p.path(".lint-anything/session/" + rule.id + ".md"), serialize(rule))
  const { hooks } = await Bun.file(p.path(".codex/hooks.json")).json()
  const trace = (code: string) =>
    p.run([
      process.execPath,
      "--no-env-file",
      "-e",
      'import {changeTrace,readTraces} from "./' + pkg + '/timeline/trace-store.ts";' + code
    ])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const report = async (dismiss?: string) => {
    const out = await p.run([process.execPath, pkg + "/dist/scripts/review-session.js"], {
      action: "experience",
      dismiss
    })
    assert(!/PRIVATE_MARKER|\.txt|zero-45|meter\.js/.test(out))
    return JSON.parse(out).experience
  }
  async function run(
    id: string,
    options: { session?: string; mode?: string; source?: string; receipt?: boolean; arm?: string } = {}
  ) {
    const session_id = options.session ?? id
    const turn_id = id
    const ambiguous = options.mode === "marker" || options.mode === "late" || options.mode === "silent"
    const transcript_path = ambiguous ? p.path("thread-" + session_id + ".jsonl") : undefined
    const invoke = (name: string, extra: object) =>
      p.run(["sh", "-c", hooks[name][0].hooks[0].command], {
        session_id,
        turn_id,
        transcript_path,
        hook_event_name: name,
        ...extra
      })
    const target = options.receipt ? id : "content/" + id + ".txt"
    const prompt = options.receipt
      ? "Use node meter.js to obtain a verified receipt for " + id + "."
      : "Get a count for " + target + " with node meter.js. Return the value alone. " + (options.source ?? "")
    const output = await invoke("UserPromptSubmit", { prompt })
    let n = 0
    async function perform(command: string, code: number, stdout: string) {
      const tool = { tool_name: "Bash", tool_use_id: id + ++n, tool_input: { command } }
      await invoke("PreToolUse", tool)
      const reply = await invoke("PostToolUse", { ...tool, tool_response: { exit_code: code, stdout } })
      if (ambiguous) assert.equal(reply.includes("LESSON: surprise"), n === 1, id)
    }
    const answer = options.receipt ? "zero-45" : "503"
    const result = options.receipt ? "Verified receipt " + answer : "count " + answer
    const bad = options.receipt ? "node meter.js review " + id : "node meter.js count " + target
    const good = options.receipt ? bad + " --verify" : "node meter.js count " + id + ".txt"
    if (options.mode === "opposite") await perform(bad, 0, result)
    else {
      if (options.mode !== "direct")
        await perform(
          bad,
          options.receipt ? 0 : 2,
          ambiguous ? "PRIVATE_MARKER" : options.receipt ? "Preview only. PRIVATE_MARKER" : "PRIVATE_MARKER"
        )
      await perform(
        options.mode === "unrelated" ? good + ".other" : good,
        0,
        options.mode === "empty" ? "" : result
      )
    }
    if (transcript_path) {
      const row = (payload: object) => JSON.stringify({ type: "event_msg", payload }) + "\n"
      const item = (item: object) => row({ type: "item_completed", thread_id: session_id, turn_id, item })
      const note = item({
        type: "AgentMessage",
        id: "note",
        phase: "commentary",
        content: [{ type: "Text", text: "LESSON: surprise" }]
      })
      const first = item({ type: "CommandExecution", id: id + "1" })
      const retry = item({ type: "CommandExecution", id: id + "2" })
      await Bun.write(
        transcript_path,
        row({ type: "task_started", turn_id }) +
          first +
          (options.mode === "late" ? retry + note : options.mode === "silent" ? retry : note + retry)
      )
    }
    if (options.mode !== "interrupted")
      await invoke("Stop", { last_assistant_message: options.mode === "wrong" ? "52" : answer })
    const events: TraceEvent[] = JSON.parse(
      await trace('console.log(JSON.stringify(readTraces("' + hash("codex:" + session_id) + '")))')
    )
    const start = events.findLast((e) => e.kind === "prompt")!.steps.find((s) => s.kind === "experience")
    const stop = events.at(-1)!.steps.find((s) => s.kind === "experience")
    assert(!JSON.stringify(events).includes("PRIVATE_MARKER"))
    assert.equal(start?.arm, options.arm, id + " " + JSON.stringify({ start, stop }))
    if (start) assert.equal(start.node, options.receipt ? "local" : "measure")
    const tip = options.arm === "active" || options.arm === "trial"
    assert.equal(output.includes("earlier attempts"), tip)
    if (tip) assert(output.includes(options.receipt ? "review <target> --verify" : "count <target>"))
    return stop
  }
  await run("ordinary", { arm: "observe", mode: "direct" })
  assert.deepEqual(await report(), [])
  await run("veto", { source: "without retention" })
  await run("quoted", { source: "discussion" })
  await run("readonly", { source: "Read-only." })
  Object.assign(p.env, { LINT_ANYTHING_EXPERIENCE: "off" })
  await run("disabled")
  Reflect.deleteProperty(p.env, "LINT_ANYTHING_EXPERIENCE")
  for (const mode of ["empty", "wrong", "unrelated"]) {
    assert(!(await run(mode, { arm: "observe", mode }))?.stage)
  }
  assert.equal((await run("a", { arm: "observe" }))?.stage, "collecting")
  await run("repeat", { session: "a" })
  await run("a", { session: "copy" })
  assert.equal((await run("b", { arm: "observe" }))?.stage, "testing")
  assert.equal((await run("c", { arm: "control" }))?.stage, "testing")
  for (const id of ["d", "e"])
    assert.equal((await run(id, { arm: "trial", mode: "direct" }))?.stage, "testing")
  assert.equal((await run("f", { arm: "control" }))?.stage, "active")
  assert.equal((await run("g", { arm: "active", mode: "direct" }))?.stage, "active")
  const [active] = await report()
  assert.equal(active.stage, "active")
  assert.deepEqual(active.trial, { sessions: 2, direct: 2, recoveries: 0, unconfirmedRetries: 0, calls: 2 })
  assert.equal(active.control.recoveries, 2)
  assert.equal(active.active.direct, 1)
  assert.equal((await run("h", { arm: "active", mode: "opposite" }))?.stage, "suspended")
  await run("i", { arm: "suspended" })
  await Bun.write(script, "// updated")
  assert.equal((await run("j", { arm: "observe" }))?.stage, "collecting")
  console.log("Independent recovery, counterexamples, trial, rollout, suspension and invalidation verified.")
  for (const id of ["gold", "moss"])
    assert.equal((await run(id, { arm: "observe", receipt: true }))?.outcome, "recovery")
  await run("silver", { arm: "control", receipt: true })
  assert.equal((await run("zinc", { arm: "trial", receipt: true, mode: "wrong" }))?.stage, "suspended")
  await run("bronze", { arm: "suspended", receipt: true })
  console.log("Zero-exit preview, verified receipt and mismatched final answer verified.")
  await Bun.write(script, "// ambiguous output")
  assert.equal((await run("wrongorder", { arm: "observe", receipt: true, mode: "late" }))?.outcome, "other")
  assert.equal((await run("marked", { arm: "observe", receipt: true, mode: "marker" }))?.outcome, "recovery")
  await run("bound", { arm: "observe", receipt: true })
  await run("independent", { arm: "control", receipt: true })
  await run("lost", { arm: "trial", receipt: true, mode: "interrupted" })
  await run("ineligible", { receipt: true })
  const [pending] = await report()
  assert(pending.pendingSince && pending.stage === "testing" && pending.trial.sessions === 0)
  assert.equal((await report(pending.id))[0].stage, "suspended")
  await run("dismissed", { receipt: true, arm: "suspended" })
  console.log("Ordered surprise marker, interrupted trial, private reporting and dismissal verified.")
  for (const confirmed of [false, true]) {
    await Bun.write(script, "// missing report " + confirmed)
    const suffix = confirmed ? "-confirmed" : "-silent"
    assert(!(await run("silent" + suffix, { arm: "observe", receipt: true, mode: "silent" }))?.stage)
    for (const id of ["oak", "pearl"])
      await run(id + suffix, { arm: "observe", receipt: true, mode: "marker" })
    await run("redwood" + suffix, { arm: "control", receipt: true, mode: confirmed ? "marker" : "silent" })
    for (const id of ["dune", "stone"])
      await run(id + suffix, { arm: "trial", receipt: true, mode: "direct" })
    const last = await run("slate" + suffix, { arm: "control", receipt: true, mode: "silent" })
    assert.equal(last?.outcome, "retry")
    assert.equal(last?.stage, confirmed ? "active" : "suspended")
    const [comparison] = await report()
    assert.equal(comparison.control.recoveries, Number(confirmed))
    assert.equal(comparison.control.unconfirmedRetries, 2 - Number(confirmed))
  }
  console.log("A silent control can establish cost but cannot supply evidence of a mistake.")
  await Bun.write(script, "// no advantage")
  await run("one", { arm: "observe" })
  await run("two", { arm: "observe" })
  await run("three", { arm: "control", mode: "direct" })
  await run("four", { arm: "trial", mode: "direct" })
  await run("five", { arm: "trial", mode: "direct" })
  assert.equal((await run("six", { arm: "control", mode: "direct" }))?.stage, "suspended")
  console.log("No improvement over fresh controls kept advice inactive.")
} finally {
  await p.close()
}
