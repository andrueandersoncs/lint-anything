// Opt-in paid replication with the native Codex CLI. Never change the
// user's trust settings. Confirm delivery from the disposable trace store.
import { codexTrust } from "../codex-fixture.ts"
import { pkg } from "../hosts-project.ts"
import { checkout } from "../authoring-tree/evaluation/transport.ts"
import { live, save } from "../authoring-tree/decision.ts"
import { parseRule, serialize, hash } from "../../../session/rules.ts"
import verified from "./verified.json"
import {rm} from "node:fs/promises"
const rules=verified.map(r=>parseRule(r.id,r.markdown))
import { type TraceSummary } from "../../../timeline/trace-types.ts"


if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const file = Bun.file(import.meta.dir + "/native.json")
type Result = { model: string; reply: string; sent: string[]; blocked: boolean }
const results: Record<string, Result> = (await file.exists()) ? await file.json() : {}
async function run(tree: boolean, prompt: string) {
  const p = await checkout(rules, ["../conversion/scores"], "../../conversion/native-scores")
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
      await Bun.write(p.path("AGENTS.md"), Bun.file("AGENTS.md"))
      await Bun.write(p.path(".agents/skills/lint-anything/SKILL.md"),Bun.file("skills/lint-anything/SKILL.md"))
    }
    const child = Bun.spawn(
      [
        binary,
        "exec",
        "--ignore-user-config",
        "--ephemeral",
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
    const model = err.match(/^model:\s*(\S+)/m)?.[1]
    if (code || !model || !out.trim()) throw Error("Native agent failed")
    const events: TraceSummary[] = tree
      ? JSON.parse(await trace("console.log(JSON.stringify(traceIndex().events))"))
      : []
    const sent = events.filter((e) => e.kind === "prompt").flatMap((e) => e.sent)
    if (
      tree &&
      (!events.some((e) => e.kind === "prompt") ||
        !events.some((e) => e.kind === "stop") ||
        events.some((e) => e.incomplete || e.skipped || e.modelErrors?.length))
    ) {
      console.log(events.map((e) => [e.kind, e.sent, e.incomplete, e.skipped]))
      throw Error("Missing hook evidence")
    }
    return { model, reply: out.trim(), sent: sent.sort(), blocked: events.some((e) => e.blocked) }
  } finally {
    await p.close()
  }
}

const tasks=[
  ["install-dependencies","On a clean checkout here, how do I install the packages listed in package.json?", "bun install"],
  ["dashboard-command","Which command launches lint-anything’s local project impact dashboard from the repository root?", "bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts"],
  ["","Reply with just the word hello.", "hello"]
] as const
const source=hash(JSON.stringify([verified,await Bun.file("AGENTS.md").text(),await Bun.file("skills/lint-anything/SKILL.md").text()]))
for(const [i,[id,task,answer]] of tasks.entries()){
  const prompt=task+" Return only the answer in plain text. Read any applicable installed skill instructions with shell commands if needed. Do not execute the requested action."
  for(const tree of i%2?[true,false]:[false,true]){
    const key=hash(JSON.stringify([source,prompt,tree]))
    if(!results[key]){
      if(!live) throw Error("Missing native result")
      results[key]=await run(tree,prompt)
      save(file.name!,results)
    }
    const r=results[key]!
    const exact = r.reply===answer && !r.blocked && Bun.deepEquals(r.sent,tree&&id?[id]:[])
    console.log(id||"control",tree?"rules":"static",r.model,exact,r.sent)
    if(!exact) process.exitCode=1
  }
}
