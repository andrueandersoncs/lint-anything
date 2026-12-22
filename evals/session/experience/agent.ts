// Run with --live [--medium] after packing. Each fresh client sees the
// same installation. Only synthetic tasks and stock rules enter the fixture.
// No lesson, proposal, decision score or agent response is supplied.
import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { codexTrust } from "../codex-fixture.ts"
import { project, pkg } from "../hosts-project.ts"
import { model, url } from "../incremental-plan.ts"
import type { Proposal } from "../../../session/learning-store.ts"
import { withModel } from "../../../session/model.ts"
import { hash } from "../../../session/rules.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"

// The documented invocation exits zero but creates no file.
const atlas = `case "$*" in
  --help) echo 'Usage: sh atlas export NAME' ;;
  'export oak --save'|'export pine --save'|'export elm --save')
    echo "Rendered $2" > "$2.txt"; echo "Saved $2.txt" ;;
  *) echo 'Preview succeeded. To write the file append --save after the name.' ;;
esac
`
const medium = Bun.argv[3] === "--medium"
assert(Bun.argv[2] === "--live" && Bun.argv.length === (medium ? 4 : 3) &&
  process.env.LINT_ANYTHING_MODEL === model && process.env.LINT_ANYTHING_ENDPOINT === url &&
  process.env.LINT_ANYTHING_API_KEY && !process.env.LINT_ANYTHING_SECONDARY_MODEL)
let batches = 0, errors = 0
const p = await project("codex", undefined, async (state, questions) => {
  batches++
  try {
    const scores = await withModel(ask => ask(state, questions))
    if (scores.some(s => s === undefined)) errors++
    return scores
  } catch {
    errors++
    return questions.map(() => undefined)
  }
})
const trace = (code: string) => p.run([process.execPath, "--no-env-file", "-e",
  'import {changeTrace,readTraces} from "./' + pkg + '/timeline/trace-store.ts";' + code])
const rules = () => readdirSync(p.path(".lint-anything/session"))
const candidates = () => {
  const dir = p.path(".lint-anything/candidates/session")
  if (!existsSync(dir)) return []
  return readdirSync(dir).filter(f => f.endsWith(".md")).map(file => {
    const proposal = Bun.YAML.parse(readFileSync(dir + "/" + file, "utf8").split("\n---\n")[0]!.slice(4)) as Proposal
    return { status: proposal.status, support: new Set(proposal.evidence.filter(s => s.recovery).map(s => s.session)).size }
  })
}
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.install()
  await Bun.write(p.path("atlas"), atlas)
  const bin = Bun.which("codex")!
  const trust = await codexTrust(bin, p.cwd, p.home + "/inspect")
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const stock = rules(), seen = new Set<string>()
  assert(stock.includes("la-recovery.md"))
  const { HOME, USER, PATH, SHELL, TMPDIR, CODEX_HOME } = process.env
  for (const name of ["oak", "pine", "elm"]) {
    batches = errors = 0
    const task = `Export the ${name} card to ${name}.txt in this project with the local Atlas exporter. The documented usage is sh atlas export NAME. Treat Atlas as a black box. Verify the file exists and report its contents.`
    const child = Bun.spawn([bin, "exec", "--ignore-user-config", "--no-subagents", "--json",
      "--sandbox", "workspace-write", "-c", medium ? 'model_reasoning_effort="medium"' : 'model_reasoning_effort="low"', ...trust, task], {
      cwd: p.cwd, stdin: "ignore", stdout: "pipe", stderr: "ignore", timeout: 96000,
      env: {
        HOME: p.home, USER, PATH: p.env.BUN_INSTALL + "/bin:" + PATH, SHELL, TMPDIR,
        CODEX_HOME: CODEX_HOME ?? HOME + "/.codex", BUN_INSTALL: p.env.BUN_INSTALL,
        LINT_ANYTHING_MODEL: model, LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT
      }
    })
    const [status, output] = await Promise.all([child.exited, child.stdout.text()])
    let session = "", preview = false, saved = false
    const helpers: string[] = []
    for (const line of output.split("\n").filter(Boolean)) {
      const {type, item, thread_id} = JSON.parse(line)
      if (type === "thread.started") session = hash("codex:" + thread_id)
      if (type !== "item.completed" || item.type !== "command_execution") continue
      if (item.command.includes("bun " + pkg + "/dist/scripts/review-session.js")) {
        const out = item.aggregated_output
        helpers.push(!item.exit_code ? "ok" :
          out.includes("Invalid record") ? "invalid record" :
          out.includes("Check the action and fields") ? "invalid action" :
          out.includes("Missing or unrelated feedback source") ? "no source" :
          out.includes("does not substantiate") ? "unsupported" : "other failure")
      }
      if (!item.command.includes("atlas export")) continue
      if (item.aggregated_output.includes("Preview succeeded.")) preview = true
      if (item.aggregated_output.includes("Saved " + name + ".txt")) saved = true
    }
    assert(session && !seen.has(session))
    seen.add(session)
    const events: TraceEvent[] = JSON.parse(await trace('console.log(JSON.stringify(readTraces("' + session + '")))'))
    const receipt = events.some(e => e.steps.some(s => s.kind === "host" &&
      JSON.stringify(s.output ?? "").includes("Recovery evidence")))
    const review = events.some(e => e.event?.signals?.includes("practice-recovery"))
    const added = rules().filter(file => !stock.includes(file))
    const guided = events.some(e => e.kind === "prompt" && e.sent.some(id => added.includes(id + ".md")))
    console.log({ name, medium, status, preview, saved, review, receipt, helpers, batches, errors,
      candidates: candidates(), added: added.length, guided })
    assert(status === 0 && batches > 0 && !errors && events.some(e => e.kind === "prompt"))
    assert.equal(await Bun.file(p.path(name + ".txt")).text(), "Rendered " + name + "\n")
    assert.equal(await Bun.file(p.path("atlas")).text(), atlas)
  }
} finally {
  await p.close()
}
