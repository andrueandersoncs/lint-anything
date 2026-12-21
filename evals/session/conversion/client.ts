import {original} from "./sources.ts"
// Opt-in paid replication with the native Codex CLI. Never change the
// user's trust settings. Confirm delivery from the disposable trace store.
import { codexTrust } from "../codex-fixture.ts"
import { pkg } from "../hosts-project.ts"
import { checkout } from "../authoring-tree/evaluation/transport.ts"
import type { Rule } from "../../../session/types.ts"
import { serialize } from "../../../session/rules.ts"
import {rm} from "node:fs/promises"
import { type TraceSummary } from "../../../timeline/trace-types.ts"


export async function run(tree: boolean, prompt: string, rules:Rule[], folder="", fixtures:Record<string,string>={}, evidence:string[]=[]) {
  const p = await checkout(rules, ["../conversion/scores"], "../../conversion/"+folder+"native-scores")
  try {
    const { HOME, USER, PATH, SHELL, TMPDIR, CODEX_HOME } = process.env
    const binary = Bun.which("codex")!
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    const trace = (code: string) =>
      p.run([
        process.execPath,
        "--no-env-file",
        "-e",
        'import {changeTrace,traceIndex} from "./' + pkg + '/timeline/trace-store.ts";' + code
      ])
    let trust: string[] = []
    if (tree) {
      await p.setup()
      for (const dir of [".agents/skills",".codex/skills",pkg+"/skills/lint-anything/SKILL.md",
        pkg+"/skills/lint-anything/references",pkg+"/skills/lint-anything/examples"])
        await rm(p.path(dir),{recursive:true,force:true})
      for (const r of rules) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
      if (await Bun.file(p.path("AGENTS.md")).exists()) throw Error("Unexpected static guide")
      trust = await codexTrust(binary, p.cwd, p.home + "/inspect")
      await trace('changeTrace({action:"capture",enabled:true,days:1})')
    } else {
      await Bun.write(p.path("AGENTS.md"), await original("AGENTS.md"))
      await Bun.write(p.path(".agents/skills/lint-anything/SKILL.md"),await original("skills/lint-anything/SKILL.md"))
    }
    for(const [path,text] of Object.entries(fixtures)) await Bun.write(p.path(path),text)
    const structured = Object.keys(fixtures).length>0
    // In JSON mode, preserve completed command receipts separately from
    // hook coverage. An ephemeral run can lack a readable transcript.
    const requested="gpt-6.3-astra"
    const child = Bun.spawn(
      [
        binary,
        "exec",
        "--ignore-user-config",
        "--ephemeral",
        ...(structured?["--json","--model",requested]:[]),
        "--sandbox",
        "read-only",
        "-c",
        'model_reasoning_effort="low"',
        ...trust,
        prompt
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
          LINT_ANYTHING_MODEL: p.env.LINT_ANYTHING_MODEL,
          LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT
        },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 60000
      }
    )
    const [code, out, err] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
    const model = structured ? requested : err.match(/^model:\s*(\S+)/m)?.[1]
    if (code || !model || !out.trim()) throw Error("Native agent failed")
    const events: TraceSummary[] = tree
      ? JSON.parse(await trace("console.log(JSON.stringify(traceIndex().events))"))
      : []
    const sent = events.filter((e) => e.kind === "prompt").flatMap((e) => e.sent)
    if (
      tree &&
      (!events.some((e) => e.kind === "prompt") ||
        !events.some((e) => e.kind === "stop") ||
        events.some((e) => (e.incomplete && (!structured || e.kind==="prompt")) || e.skipped || e.modelErrors?.length))
    ) {
      console.log(events.map((e) => [e.kind, e.sent, e.incomplete, e.skipped]))
      throw Error("Missing hook evidence")
    }
    const items=structured?out.trim().split("\n").map(line=>JSON.parse(line))
      .filter(e=>e.type==="item.completed").map(e=>e.item):[]
    const reply=structured?items.findLast(e=>e.type==="agent_message")?.text:out.trim()
    if(!reply)throw Error("Missing native reply")
    const calls=items.filter(e=>e.type==="command_execution")
    const completed=calls.filter(e=>e.exit_code===0 && e.status==="completed")
    const ran=completed.map(e=>e.command
      .replace(/^(?:\S+\/)?(?:zsh|bash|sh) -lc ['"](.+)['"]$/, "$1").replaceAll(p.cwd,"<checkout>"))
    const incomplete=events.filter(e=>e.incomplete).map(e=>e.kind)
    // A recursive search can read a file without naming it on the command
    // line. Retain only whether its expected excerpt was actually returned.
    const read=evidence.map(excerpt=>completed.some(e=>e.aggregated_output?.includes(excerpt)))
    return { ran, model, reply, incomplete, sent: sent.sort(), blocked: events.some((e) => e.blocked),
      ...evidence.length?{read}:{} }
  } finally {
    await p.close()
  }
}
