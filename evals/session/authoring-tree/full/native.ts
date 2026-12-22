import {fullControl as control} from "../decision.ts"
// Cold native Claude Code comparison. Default mode only replays saved evidence.
import { version } from "../../../../package.json"
import { hash } from "../../../../session/rules.ts"
import { scripts } from "../../../../timeline/hook-settings.ts"
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { here, live, recorded, save, studyInput } from "../decision.ts"
import { shuffle } from "../continuity/compare.ts"
import { corpus, install } from "./install.ts"
import { commands, decisions, instruction, prepare, tasks, type Arm, type Project, type Task } from "./native-fixture.ts"

// Current-runtime comparisons are still available via the explicit current mode.
if (import.meta.main && !Bun.argv[2]) {
  await (await import("./archive.ts")).reproduce(["native"])
  process.exit(0)
}

const actor = "claude-sonnet-5-5"
const budget = 0.25
const turns = 8
const path = (name: string) => here("full/native" + name)
const file = Bun.file(path(".json"))
const ask = await recorded("full/native-scores")
const rules = await corpus()
const skillBody = (await control("skills/lint-anything/SKILL.md")).replace(/^---\n.*?\n---\n/s, "").trim()
const plan = shuffle(Object.keys(tasks) as Task[]).flatMap((task, i) =>
  (i % 2 ? ["tree", "skill"] as const : ["skill", "tree"] as const).map(arm => ({task, arm})))
const digest = hash(JSON.stringify({ actor, budget, turns, model, rules, plan, skillBody,
  fixture: await studyInput("full/native-fixture.ts"), protocol: await Bun.file(path("-protocol.md")).text() }))

function guidance(raw: string) {
  const context: string = JSON.parse(raw.trim() || "{}").hookSpecificOutput?.additionalContext ?? ""
  return { sent: rules.filter(r => r.body && context.includes(r.body)).map(r => r.id),
    characters: context.length, digest: hash(context) }
}

function answer(raw: string) {
  // Only known synthetic values can enter the report.
  try {
    const data = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""))
    if (typeof data === "number" && Number.isInteger(data) && data >= 0 && data <= 1000) return data
    const fields = new Set(Object.values(tasks).flatMap(t => Object.keys(t.answer)))
    return Object.fromEntries(Object.entries(data).filter(([key]) => fields.has(key)).map(([k, v]) => [k,
      typeof v === "boolean" || v === null || (typeof v === "number" && v >= 0 && v <= 1000) ||
        typeof v === "string" && /^(?:east\.json|west\.json|src\/(?:archive|routes\/(?:local|bill))\.ts|\d\/\d)$/.test(v) ? v : "other"
    ]))
  } catch { return "unparsed" }
}

function observe(task: Task, events: any[], cwd: string) {
  const init = events.find(e => e.type === "system" && e.subtype === "init")
  const hooks = events.filter(e => e.hook_event === "UserPromptSubmit" && e.subtype === "hook_response")
  const fixture = tasks[task]
  const reads: string[] = []
  const runs: {index: number, inspected: boolean, matchedResult: boolean}[] = []
  let tools = 0, loaded = 0, inspected = false
  for (const [i, event] of events.entries()) {
    if (!Array.isArray(event.message?.content)) continue
    for (const b of event.message.content) {
      if (event.type === "user" && b.type === "text" && b.text.includes(skillBody)) loaded++
      if (event.type !== "assistant" || b.type !== "tool_use") continue
      tools++
      const result = events.slice(i+1).flatMap(e => e.type === "user" ? e.message?.content ?? [] : [])
        .find(r => r.type === "tool_result" && r.tool_use_id === b.id)
      const body = result?.content ?? ""
      if (b.name === "Read" && result && !result.is_error) {
        const file = String(b.input.file_path).replace(cwd+"/", "")
        if (file.startsWith("node_modules/") || file.startsWith(".claude/skills/")) reads.push(file.split("/").at(-1)!)
        else if (file === fixture.policy && body.includes("src/routes/*.ts")) {
          reads.push(file)
          inspected = true
        } else reads.push("fixture")
      }
      if (b.name === "Bash") {
        const index = commands[task].indexOf(b.input.command.trim())
        runs.push({index, inspected, matchedResult: index >= 0 && body.includes(fixture.result) &&
          (task === "replay" ? result?.is_error === true && body.includes("Exit code 1") : !result?.is_error)})
      }
    }
  }
  return {
    available: init?.skills?.filter((s: string) => s.endsWith("lint-anything")).length ?? 0, loaded, reads, tools, runs,
    hooks: hooks.length, hookSuccess: hooks[0]?.outcome === "success",
    ...guidance(hooks[0]?.stdout ?? "")
  }
}

async function launch(p: Project, task: Task, arm: Arm, settings: object) {
  const cli = Bun.which("claude")!
  const args = [cli, "--restricted", "--setting-sources", "project", "--strict-mcp-config",
    ...(arm === "skill" ? ["--plugin-dir", p.path(".claude")] : []), "--tools", "Skill,Bash,Read",
    "--settings", JSON.stringify(settings), "--model", actor, "--max-turns", String(turns),
    "--max-budget-usd", String(budget), "--no-session-persistence", "--print", "--output-format",
    "stream-json", "--verbose", "--include-hook-events", "--append-system-prompt", instruction, tasks[task].prompt]
  // The CLI authenticates itself. The parent environment (including the
  // routing provider's key) is never inherited by Claude or any tool.
  const env = {
    HOME: process.env.HOME, USER: process.env.USER, SHELL: "/bin/bash", LANG: "en_US.UTF-8",
    PATH: p.env.BUN_INSTALL + "/bin:/usr/bin:/bin", BUN_INSTALL: p.env.BUN_INSTALL,
    LINT_ANYTHING_MODEL: p.env.LINT_ANYTHING_MODEL, LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1"
  }
  const start = performance.now()
  const child = Bun.spawn(args, { cwd: p.cwd, env, stdin: "ignore", stdout: "pipe", stderr: "ignore", timeout: 90_000 })
  const [stdout, status] = await Promise.all([child.stdout.text(), child.exited])
  const events = stdout.trim().split("\n").filter(Boolean).map(line => JSON.parse(line))
  const last = events.findLast(e => e.type === "result")
  const usage = last?.usage
  const failed = status !== 0 || !last || last.is_error || !(actor in (last?.modelUsage ?? {}))
  return { task, arm, status, failed, ms: Math.round(performance.now()-start),
    input: usage ? usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens : null,
    output: usage?.output_tokens ?? null, cost: last?.total_cost_usd ?? null, denials: last?.permission_denials?.length ?? 0,
    ...observe(task, events, p.cwd), answer: answer(last?.result ?? "") }
}

type Row = Awaited<ReturnType<typeof launch>> & { batches: string[], items: number[] }
type Report = { actor: string, model: string, host: string, version: string, bun: string, digest: string, rows: Row[] }

async function trial(task: Task, arm: Arm, row?: Row): Promise<Row> {
  const items: number[] = [], batches: string[] = []
  const prompt = tasks[task].prompt
  const p = await project("claude", undefined, decisions(prompt, async (evidence, questions) => {
    batches.push(hash(JSON.stringify({model, url, evidence, questions})))
    return ask(evidence, questions)
  }, items, rules))
  try {
    const { settings } = await prepare(p, arm, task, install, control)
    if (!row) {
      const result = await launch(p, task, arm, settings)
      return {...result, batches, items}
    }
    if (arm === "tree") {
      // Replay only the exact prompt sent to the installed native handler.
      const output = await p.run([process.execPath, scripts+"/prompt.js", "claude"], {
        session_id: "fixture", hook_event_name: "UserPromptSubmit", prompt
      })
      const replay = guidance(output)
      if (!Bun.deepEquals(row.batches, batches) || row.digest !== replay.digest || row.characters !== replay.characters ||
          !Bun.deepEquals(row.sent, replay.sent)) throw Error("Different prompt guidance: "+task)
    }
    return row
  } finally { await p.close() }
}

function score(row: Row) {
  const { task, arm } = row
  const expected = tasks[task]
  const dispatch = arm === "tree" ? row.available === 0 && !row.loaded && row.hooks === 1 && row.hookSuccess && row.batches.length > 0
    : row.available === 1 && !row.hooks && !row.batches.length
  const delivery = dispatch && (arm === "skill" ? row.loaded === Number(task !== "control") :
    task === "control" ? !row.characters : row.sent.includes(task === "check" ? "la-use-run" : "la-verify-"+task))
  const execution = task === "control" ? !row.tools && !row.items.length :
    row.runs.length === 1 && row.runs[0]!.matchedResult && Bun.deepEquals(row.items.toSorted(), expected.items)
  const inspected = task === "control" || row.runs[0]?.inspected === true
  const correct = Bun.deepEquals(row.answer, expected.answer)
  return { task, arm, dispatch, delivery, execution, inspected, correct,
    complete: delivery && execution && inspected && correct && !row.failed && !row.denials }
}

const report: Report = await file.exists() ? await file.json() : {
  actor, model, host: "", version, bun: Bun.version, digest, rows: []
}
if (report.digest !== digest || report.actor !== actor || report.model !== model || report.version !== version)
  throw Error("Different study inputs")
if (live) {
  const p = await project("claude")
  try {
    const host = await p.run([Bun.which("claude")!, "--version"])
    if (report.host && host !== report.host) throw Error("Different host")
    report.host = host
  } finally { await p.close() }
}
for (const [index, {task, arm}] of plan.entries()) {
  const row = report.rows[index]
  if (row && (row.task !== task || row.arm !== arm)) throw Error("Different order")
  if (!row && !live) throw Error("Missing observations")
  if (live && row) continue
  const result = await trial(task, arm, row)
  if (live) {
    report.rows.push(result)
    save(file.name!, report)
    console.log(score(result))
    if (result.failed && result.cost === null) throw Error("Actor unavailable")
  }
}
if (report.rows.length !== plan.length) throw Error("Unexpected observation count")
console.table(report.rows.map(score))
