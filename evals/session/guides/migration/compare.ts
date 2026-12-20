// Controlled first replies. Capture what the packaged prompt hook actually
// returned, then supply it unchanged to a fresh agent without other hooks.
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hash } from "../../../../session/rules.ts"
import { save, live } from "../../authoring-tree/decision.ts"
import { author } from "../../authoring-tree/full/author.ts"
import { measure } from "./hooks.ts"
import { development, fresh, clients, task } from "./cases.ts"
const guide = await Bun.file(import.meta.dir + "/original.md").text()
const panel = [...development, ...fresh]
const contexts = await measure(panel)
const file = Bun.file(import.meta.dir + "/drafts.json")
type Reply = { draft: string; model: string }
const answers: Record<string, Reply> = (await file.exists()) ? await file.json() : {}
async function codex(mode: string, context: string, prompt: string) {
  const cwd = await mkdtemp(join(tmpdir(), "lint-client-"))
  try {
    if (mode === "guide") await Bun.write(join(cwd, "AGENTS.md"), context)
    const { HOME, PATH, USER, TMPDIR, CODEX_HOME, SHELL } = process.env
    const p = Bun.spawn(
      [
        "codex",
        "exec",
        "--ignore-user-config",
        "--ephemeral",
        "--skip-git-repo-check",
        "--sandbox",
        "read-only",
        "-c",
        'model_reasoning_effort="low"',
        ...(mode === "tree" ? ["-c", "developer_instructions=" + JSON.stringify(context)] : []),
        prompt
      ],
      {
        cwd,
        env: { HOME, PATH, USER, TMPDIR, CODEX_HOME, SHELL },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 45000
      }
    )
    const [code, out, err] = await Promise.all([p.exited, p.stdout.text(), p.stderr.text()])
    const model = err.match(/^model:\s*(\S+)/m)?.[1]
    if (code || !model || !out.trim()) throw Error("Codex execution failed")
    return { draft: out.trim(), model }
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}
const modes = ["guide", "tree", "none"] as const
const tasks = panel.filter((row) => row.length > 2)
const results: Record<string, string[]> = {}
for (const host of ["codex", "claude"]) {
  for (const [i, [name, text, ...want]] of tasks.entries()) {
    const prompt = task(text)
    const expected = want.map((id) => clients[id][0]).sort()
    for (let j = 0; j < modes.length; j++) {
      const mode = modes[(i + j) % 3]!
      const system = mode === "guide" ? guide : mode === "tree" ? contexts[name]! : ""
      const key = hash(JSON.stringify([host, mode, system, prompt]))
      if (!answers[key]) {
        if (!live) throw Error("Missing agent response " + key)
        const { draft, model } =
          host === "codex"
            ? await codex(mode, system, prompt)
            : await author(system || "You are a coding assistant.", prompt)
        if (!draft) throw Error("Unavailable response " + host + " " + name)
        answers[key] = { model, draft }
        save(file.name!, answers)
      }
      const { model, draft } = answers[key]!
      const actual = draft
        .replaceAll("`", "")
        .split("\n")
        .map((x) => x.trim())
        .sort()
      const ok = Bun.deepEquals(expected, actual)
      // Record strict formatting and client choice as separate outcomes.
      const selected = expected.every((client) =>
        actual.some((line) => line === client || line.startsWith(client + "."))
      )
      if (mode !== "none" && !selected) throw Error("Missing client " + name + " " + mode)
      const misses = (results[host + " " + mode] ??= [])
      if (!ok) misses.push(name)
      console.log(model, name, mode, ok, JSON.stringify(draft))
    }
  }
}
console.log(results)
const ledger = Bun.file(import.meta.dir + "/misses.json")
if (live && !(await ledger.exists())) save(ledger.name!, results)
if (!Bun.deepEquals(results, await Bun.file(ledger.name!).json())) throw Error("Changed first replies")
