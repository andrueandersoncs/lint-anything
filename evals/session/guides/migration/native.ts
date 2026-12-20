// Opt-in paid replication with the native Codex CLI. Never change the
// user's trust settings. Confirm delivery from the disposable trace store.
import { codexTrust } from "../../codex-fixture.ts"
import { pkg } from "../../hosts-project.ts"
import { checkout } from "../../authoring-tree/evaluation/transport.ts"
import { live, save } from "../../authoring-tree/decision.ts"
import { serialize } from "../../../../session/rules.ts"
import { rules } from "./hooks.ts"
import { type TraceSummary } from "../../../../timeline/trace-types.ts"
import { clients, development, fresh, task } from "./cases.ts"

const file = Bun.file(import.meta.dir + "/native.json")
type Result = { model: string; reply: string; sent: string[]; blocked: boolean }
const results: Record<string, Result> = (await file.exists()) ? await file.json() : {}
async function run(tree: boolean, prompt: string) {
  const p = await checkout(rules, ["../guides/migration/hook"], "../../guides/migration/native-scores")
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
      for (const r of rules) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
      if (await Bun.file(p.path("AGENTS.md")).exists()) throw Error("Unexpected static guide")
      trust = await codexTrust(binary, p.cwd, p.home + "/inspect")
      await trace('changeTrace({action:"capture",enabled:true,days:1})')
    } else await Bun.write(p.path("AGENTS.md"), Bun.file(import.meta.dir + "/original.md"))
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
for (const [i, [name, text, ...want]] of [...development, ...fresh]
  .filter(([id]) => ["two", "paired", "query", "cache"].includes(id))
  .entries()) {
  for (const tree of i % 2 ? [false, true] : [true, false]) {
    const key = name + (tree ? "-tree" : "-guide")
    if (!results[key]) {
      if (!live) throw Error("Missing native reply " + key)
      results[key] = await run(tree, task(text))
      save(file.name!, results)
    }
    const { reply, model, sent, blocked } = results[key]!
    console.log(key, model, sent, blocked, reply)
    if (
      blocked ||
      !Bun.deepEquals(sent, tree ? want.map((k) => "bun-" + k).sort() : []) ||
      !Bun.deepEquals(reply.split("\n").sort(), want.map((k) => clients[k][0]).sort())
    )
      throw Error("Unexpected result " + key)
  }
}
