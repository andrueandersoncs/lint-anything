import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { safeText } from "../../session/privacy.ts"
import { hash } from "../../session/rules.ts"
import {
  digest,
  leaves,
  operations,
  protocol,
  scheduled,
  system,
  type Job,
  type Row,
  type Turn
} from "./coding-plan.ts"

const { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG } = process.env
const environment = { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" }

export async function coding(job: Job, row: Row, feedback?: string) {
  const start = performance.now()
  const cwd = await mkdtemp(join(tmpdir(), "lint-coding-"))
  const receipt = row.instructions.length ? hash(row.id).slice(0, 8) : "NONE"
  const guidance = leaves
    .filter((rule) => row.instructions.includes(rule.id))
    .map((rule) => rule.body)
    .join("\n")
  let context = ""
  try {
    if (guidance) {
      const guide = Bun.file(join(cwd, "CLAUDE.md"))
      await Bun.write(guide, "Repository guidance:\n" + guidance + "\nReceipt: " + receipt)
      context = "\n" + (await guide.text())
      row.chars += context.length
    }
    const input = job.task.instructions.join("\nUser update: ") + (feedback ? "\nSimulator feedback: " + feedback : "")
    const p = Bun.spawn(
      [
        "claude",
        "-p",
        "--model",
        job.model,
        "--restricted",
        "--tools",
        "",
        "--setting-sources",
        "project",
        "--disable-slash-commands",
        "--strict-mcp-config",
        "--no-session-persistence",
        "--system-prompt",
        system + context,
        "--output-format",
        "json",
        "--max-budget-usd",
        String(protocol.expenseCeilingPerCall),
        input
      ],
      {
        cwd,
        env: environment,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
        timeout: protocol.codingTimeout
      }
    )
    const [raw, code] = await Promise.all([p.stdout.text(), p.exited])
    const parsed = JSON.parse(raw || "{}")
    const last = Array.isArray(parsed) ? parsed.at(-1) : parsed
    const turn: Turn = {
      receipt: false,
      ops: [],
      answer: "",
      model: Object.keys(last?.modelUsage ?? {})[0] ?? "unavailable",
      cost: last.total_cost_usd ?? 0,
      input: last.usage?.input_tokens ?? 0,
      cached: (last.usage?.cache_read_input_tokens ?? 0) + (last.usage?.cache_creation_input_tokens ?? 0),
      output: last.usage?.output_tokens ?? 0,
      duration: Math.round(performance.now() - start)
    }
    row.turns.push(turn)
    if (code || last.is_error) {
      turn.failure = "host"
      return
    }
    if (turn.model !== job.model) {
      turn.failure = "version"
      return
    }
    try {
      const response = JSON.parse(last.result.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""))
      turn.receipt = response.receipt === receipt
      if (
        !Array.isArray(response.ops) ||
        response.ops.length > protocol.operations ||
        !response.ops.every((key: unknown) => typeof key === "string" && Object.hasOwn(operations, key)) ||
        typeof response.answer !== "string" ||
        response.answer.length > 500 ||
        !safeText(response.answer) ||
        /(?:\/Users\/|@|\/private\/)/.test(response.answer)
      )
        throw Error()
      turn.ops = response.ops
      turn.answer = response.answer
    } catch {
      turn.failure = "format"
    }
    return turn
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}

export async function wave(name: string, arms: string, run: (job: Job, row: Row) => Promise<void>) {
  const file = Bun.file(import.meta.dir + "/coding-" + name + ".json")
  const data: { digest: string; order: string[]; rows: Row[] } = (await file.exists())
    ? await file.json()
    : { digest, order: [], rows: [] }
  if (data.digest !== digest) throw Error("Different protocol")
  const jobs = scheduled(arms)
  const key = ({ model, arm, task }: Job) => [model, arm, task.family].join("/")
  data.order = jobs.map(key)
  let index = 0
  const save = async () => {
    const snapshot = JSON.stringify(data, null, 2) + "\n"
    await Bun.write(file, snapshot)
  }
  let pending = Promise.resolve()
  async function worker() {
    while (index < jobs.length) {
      const job = jobs[index++]!
      const id = key(job)
      if (data.rows.some((r) => r.id === id)) continue
      const row: Row = {
        id,
        arm: job.arm,
        family: job.task.family,
        model: job.model,
        duration: 0,
        turns: [],
        instructions: [],
        chars: 0
      }
      const start = performance.now()
      try {
        await run(job, row)
      } catch {
        row.failure = "execution"
      }
      row.duration = Math.round(performance.now() - start)
      data.rows.push(row)
      pending = pending.then(save)
      await pending
      console.log(data.rows.length, id, row.failure ?? row.turns[0]?.failure ?? "done", row.turns[0]?.receipt)
    }
  }
  await Promise.all([worker(), worker()])
}
if (import.meta.main)
  await wave("ab", "AB", async (job, row) => {
    if (job.arm === "B") row.instructions = leaves.map((rule) => rule.id)
    const turn = await coding(job, row)
    row.execution = turn?.ops ?? []
  })
