import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { safeText } from "../../session/privacy.ts"
import { hash } from "../../session/rules.ts"
import { digest, lessons, plan } from "./coding-memory-plan.ts"

const { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG } = process.env
const env = { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1" }
interface Reply {
  model: string
  cost: number
  ms: number
  input: number
  output: number
  value?: any
  failure?: string
}
export async function invoke(model: string, system: string, prompt: string, budget: number): Promise<Reply> {
  const cwd = await mkdtemp(join(tmpdir(), "lint-lesson-"))
  const start = performance.now()
  try {
    const p = Bun.spawn(
      [
        "claude",
        "-p",
        "--model",
        model,
        "--restricted",
        "--tools",
        "",
        "--setting-sources",
        "project",
        "--disable-slash-commands",
        "--strict-mcp-config",
        "--no-session-persistence",
        "--system-prompt",
        system,
        "--output-format",
        "json",
        "--max-budget-usd",
        String(budget),
        prompt
      ],
      {
        cwd,
        env,
        stdin: "ignore",
        stdout: "pipe",
        stderr: "ignore",
        timeout: plan.timeout
      }
    )
    const [raw, code] = await Promise.all([p.stdout.text(), p.exited])
    const parsed = JSON.parse(raw || "{}")
    const last = Array.isArray(parsed) ? parsed.at(-1) : parsed
    const result: Reply = {
      model: Object.keys(last?.modelUsage ?? {})[0] ?? "unavailable",
      cost: last.total_cost_usd ?? 0,
      ms: Math.round(performance.now() - start),
      output: last.usage?.output_tokens ?? 0,
      input:
        (last.usage?.input_tokens ?? 0) +
        (last.usage?.cache_read_input_tokens ?? 0) +
        (last.usage?.cache_creation_input_tokens ?? 0)
    }
    if (code || last.is_error || model !== result.model) return { ...result, failure: "host" }
    try {
      const text = last.result.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "")
      if (!safeText(text) || /(?:\/Users\/|@|\/private\/)/.test(text)) throw Error()
      result.value = JSON.parse(text)
    } catch {
      result.failure = "format"
    }
    return result
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}
export const memoryPath = (name: string) => Bun.file(import.meta.dir + "/coding-memory-" + name + ".json")
export async function runSet<T>(name: string, items: T[], id: (t: T) => string, run: (t: T) => Promise<any>) {
  const file = memoryPath(name)
  const record: { digest: string; rows: any[] } = (await file.exists()) ? await file.json() : { digest, rows: [] }
  if (record.digest !== digest) throw Error("Input mismatch")
  let seed = plan.seed,
    index = 0
  const order = items
    .map((item) => ({ item, position: (seed = (seed * 16807) % 2147483647) }))
    .sort((a, b) => a.position - b.position)
  let pending = Promise.resolve()
  async function worker() {
    while (index < order.length) {
      const { item } = order[index++]!
      if (record.rows.some((row) => row.id === id(item))) continue
      const value = await run(item)
      record.rows.push({ id: id(item), ...value })
      pending = pending.then(async () => {
        await Bun.write(file, JSON.stringify(record, null, 2) + "\n")
      })
      await pending
      console.log(name, id(item), value.failure ?? "done")
    }
  }
  await Promise.all([worker(), worker()])
}

export type Job = { lesson: (typeof lessons)[number]; model: string; index: number }
export async function students(name: string, match: (job: Job) => Promise<{ guide?: string; failure?: string }>) {
  const jobs = plan.models.flatMap((model) =>
    lessons.flatMap((lesson) => lesson.tasks.map((_, index) => ({ model, lesson, index })))
  )
  const id = ({ lesson, model, index }: Job) => [lesson.id, model, index].join("/")
  await runSet(name, jobs, id, async (job) => {
    const { guide, failure } = await match(job)
    if (failure) return { failure }
    const receipt = guide ? hash(id(job)).slice(0, 8) : "NONE"
    const system = plan.student + (guide ? "\nRepository guidance: " + guide + "\nReceipt: " + receipt : "")
    const res = await invoke(job.model, system, job.lesson.tasks[job.index]![0], plan.studentBudget)
    const { value, ...metrics } = res
    if (value?.receipt !== receipt || typeof value?.answer !== "string")
      return { ...metrics, failure: res.failure ?? "receipt" }
    return { ...metrics, disclosed: !!guide, receipt: true, answer: value.answer }
  })
}
if (import.meta.main) {
  await runSet(
    "authors",
    [...lessons],
    (lesson) => lesson.id,
    async (lesson) => invoke(plan.authorModel, plan.author, lesson.correction, plan.authorBudget)
  )
  await students("empty", async () => ({}))
}
