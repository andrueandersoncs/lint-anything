import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { createHash } from "node:crypto"

export const digest = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex")
export type Call = { cmd: string; code: number | null; output: string }
export type Note = { after: number; text: string }
export type Run = {
  input: string
  ms: number
  tokens: { input: number; cached: number; output: number } | null
  calls: Call[]
  notes: Note[]
  reply: string
  status: number
}

// Run only on the fixed local fixtures. Never send repository paths, instructions or exports.
export async function run(prompt: string, files: Record<string, string> = {}): Promise<Run> {
  const cwd = await mkdtemp(join(tmpdir(), "experience-"))
  try {
    for (const [name, body] of Object.entries(files)) await Bun.write(join(cwd, name), body)
    const { HOME, PATH, USER, TMPDIR, SHELL, CODEX_HOME } = process.env
    const start = performance.now()
    const child = Bun.spawn(
      [
        Bun.which("codex")!,
        "exec",
        "--ignore-user-config",
        "--ephemeral",
        "--json",
        "--sandbox",
        "read-only",
        "--no-subagents",
        "--skip-git-repo-check",
        "-c",
        'model_reasoning_effort="low"',
        prompt
      ],
      {
        cwd,
        env: { HOME, PATH, USER, TMPDIR, SHELL, CODEX_HOME },
        stdin: "ignore",
        stdout: "pipe",
        stderr: "pipe",
        timeout: 90000
      }
    )
    const [status, out] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
    const ms = Math.round(performance.now() - start)
    const calls: Call[] = [],
      notes: Note[] = []
    let reply = "",
      tokens: Run["tokens"] = null
    for (const line of out.trim().split("\n").filter(Boolean)) {
      const e = JSON.parse(line)
      if (e.type === "turn.completed")
        tokens = { input: e.usage.input_tokens, cached: e.usage.cached_input_tokens, output: e.usage.output_tokens }
      if (e.type !== "item.completed") continue
      const item = e.item
      const clean = (x: string) => x.replaceAll(cwd, "<fixture>").trim()
      if (item.type === "command_execution") {
        calls.push({
          cmd: clean(item.command).replace(/^\S+\/zsh -lc '(.+)'$/s, "$1"),
          code: item.exit_code,
          output: clean(item.aggregated_output).slice(0, 1600)
        })
      }
      if (item.type === "agent_message") {
        const msg = clean(item.text)
        for (const text of msg.split("\n")) if (/^LESSON:/i.test(text)) notes.push({ after: calls.length, text })
        if (item.phase === "final_answer" || !item.phase)
          reply = msg
            .split("\n")
            .filter((s: string) => !/^LESSON:/i.test(s))
            .join("\n")
            .trim()
      }
    }
    return screen({ input: digest([prompt, files]), ms, status, tokens, calls, notes, reply })
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}

// Collapse long directory listings to names. No file ownership, sizes or dates
// are needed to evaluate the synthetic tasks. Only these vetted fixtures are in scope.
export function screen(row: Run): Run {
  return {
    ...row,
    calls: row.calls.map((c) => ({
      ...c,
      output: c.output
        .split("\n")
        .map((s) => s.replace(/^[bcdlps-][rwxStTs@+.-]{9,12}\s+\d+\s+\S+\s+\S+\s+\d+\s+\S+\s+\d+\s+[\d:]+\s+/, ""))
        .filter((s) => !/^total \d+$/.test(s))
        .join("\n")
    }))
  }
}

// Every stage can replay saved receipts without a login. Live trials keep the
// first result including failures, and refuse to reuse it for different inputs.
export async function stored(
  dir: string,
  key: string,
  prompt: string,
  live = false,
  files: Record<string, string> = {}
) {
  const path = join(dir, key + ".json")
  const archive = Bun.file(join(dir, "observations.json"))
  let row: Run | undefined
  if (await archive.exists()) {
    if (live) throw Error("Use a separate directory for live trials")
    row = (await archive.json())[key]
  } else {
    if (live && !(await Bun.file(path).exists())) {
      row = await run(prompt, files)
      await Bun.write(path, JSON.stringify(row, null, 2) + "\n")
    } else row = await Bun.file(path).json()
  }
  if (!row || row.input !== digest([prompt, files])) throw Error("Missing or changed input for " + key)
  return row
}
