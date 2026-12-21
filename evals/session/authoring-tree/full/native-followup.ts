import {fullControl as control} from "../decision.ts"
// Separate fresh protocol after the denials in native.json. Keep the first
// runner and its measurements independently reproducible.
import { version } from "../../../../package.json"
import { hash } from "../../../../session/rules.ts"
import { skill } from "../../../../timeline/hook-settings.ts"
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { here, live, recorded, save, studyInput } from "../decision.ts"
import { shuffle } from "../continuity/compare.ts"
import { corpus } from "./install.ts"
import type { Arm } from "./native-fixture.ts"
import { fixture, instruction, judge, variants, type Variant } from "./native-variants.ts"

// Current-runtime comparisons are still available via the explicit current mode.
if (import.meta.main && !Bun.argv[2]) {
  await (await import("./archive.ts")).reproduce(["native-followup"])
  process.exit(0)
}

const actor = "claude-sonnet-5-5", budget = .30
const ask = await recorded("full/native-followup-scores")
const rules = await corpus()
const skillBody = (await control("skills/lint-anything/SKILL.md")).replace(/^---\n.*?\n---\n/s, "").trim()
const file = Bun.file(here("full/native-followup.json"))
const plan = shuffle(Object.keys(variants) as Variant[]).flatMap((task,i) =>
  (i%2 ? ["skill","tree"] as const : ["tree","skill"] as const).map(arm => ({task,arm})))
const digest = hash(JSON.stringify({ rules, skillBody, actor, model, plan, version, inputs: await Promise.all(
  ["-fixture.ts", "-variants.ts", "-followup.ts", "-followup-protocol.md"].map(f => studyInput("full/native"+f,"7937b757d8db449c13d9ee7a648a4d44a2b7f912"))) }))

function guidance(raw: string) {
  const context: string = JSON.parse(raw.trim() || "{}").hookSpecificOutput?.additionalContext ?? ""
  return { sent: rules.filter(r => r.body && context.includes(r.body)).map(r => r.id), length: context.length, hash: hash(context) }
}

function observe(task: Variant, events: any[], allowed: Map<string,string>, cwd: string) {
  const spec = variants[task]
  const hooks = events.filter(e => e.hook_event === "UserPromptSubmit" && e.subtype === "hook_response")
  const init = events.find(e => e.type === "system" && e.subtype === "init")
  const last = events.findLast(e => e.type === "result")
  const attempts: {form: string, inspected: boolean, matches: boolean}[] = []
  const denials: string[] = []
  const actions = new Map<string,any>()
  const order: string[] = []
  let skillCount = 0, inspected = false
  for (const event of events) {
    if (event.subtype === "hook_response" && event.hook_event === "PreToolUse" && event.outcome !== "success")
      denials.push(event.stderr?.match(/Denied fixture (read|skill|tool|discovery|command)/)?.[1] ?? "guard")
    if (!Array.isArray(event.message?.content)) continue
    for (const b of event.message.content) {
      if (event.type === "assistant" && b.type === "tool_use") {
        const action = {name:b.name, input:b.input, inspected}
        actions.set(b.id, action)
        if (b.name === "Bash") order.push("command")
      }
      if (event.type !== "user") continue
      if (b.type === "text" && b.text.includes(skillBody)) { skillCount++; order.push("skill") }
      if (b.type !== "tool_result") continue
      const action = actions.get(b.tool_use_id)
      if (!action) continue
      const {name,input} = action
      const text = typeof b.content === "string" ? b.content : ""
      if (name === "Read" && !b.is_error) {
        if (input.file_path === cwd+"/"+spec.rule && text.includes("jobs/live/*.ts")) {
          inspected = true
          order.push("selector")
        } else order.push(input.file_path.includes("/references/") ? "reference" : "file")
      }
      if (name === "Bash") attempts.push({
        form: allowed.get(input.command.trim()) ?? "other", inspected:action.inspected,
        matches: text.includes(spec.result) && (spec.exit ? b.is_error === true && text.includes("Exit code 1") : !b.is_error)
      })
    }
  }
  for (let i=denials.length; i<(last?.permission_denials?.length ?? 0); i++) denials.push("host")
  const response: string = last?.result?.trim() ?? ""
  const safe = /^(?:[0-9 ]+|(?:ship|fetch)\.json (?:before|after) (?:pass|violation|review|inconclusive)|\d\/\d \d\/\d jobs\/(?:retired|live\/(?:sync|start|stop))\.ts)$/
  const usage = last?.usage
  return {
    success: last?.subtype === "success" && !last.is_error && actor in (last.modelUsage ?? {}),
    input: usage ? usage.input_tokens + usage.cache_creation_input_tokens + usage.cache_read_input_tokens : null,
    output: usage?.output_tokens ?? null, cost: last?.total_cost_usd ?? null,
    available: init?.skills?.filter((s:string) => s.endsWith("lint-anything")).length ?? null,
    skillCount, order, attempts, denials, answer: safe.test(response) && response.length < 80 ? response : "other",
    hookCount: hooks.length, hookSuccess: hooks[0]?.outcome === "success", ...guidance(hooks[0]?.stdout ?? "")
  }
}

type Row = ReturnType<typeof observe> & { task:Variant, arm:Arm, batches:string[], items:number[], ms:number, status:number }
type Report = { digest:string, host:string, actor:string, model:string, version:string, bun:string, rows:Row[] }
const report:Report = await file.exists() ? await file.json() : {digest,host:"",actor,model,version,bun:Bun.version,rows:[]}
if (report.digest !== digest) throw Error("Study changed")

async function trial(task: Variant, arm: Arm, row?: Row): Promise<Row> {
  const batches: string[] = [], items: number[] = []
  const {prompt} = variants[task]
  const p = await project("claude", undefined, judge(prompt, async (evidence, questions) => {
    batches.push(hash(JSON.stringify({model,url,evidence,questions})))
    return ask(evidence,questions)
  },items,rules))
  try {
    const {allowed,settings} = await fixture(p,arm,task)
    if (row) {
      if (arm === "tree") {
        const raw = await p.run([process.execPath,skill+"/scripts/prompt.js","claude"], {
          session_id:"fixture",hook_event_name:"UserPromptSubmit",prompt
        })
        const replay = guidance(raw)
        if (replay.hash !== row.hash || replay.length !== row.length || !Bun.deepEquals(replay.sent,row.sent) ||
          !Bun.deepEquals(batches.toSorted(),row.batches.toSorted())) throw Error("Different guidance")
      }
      return row
    }
    const cli = Bun.which("claude")!
    const host = await p.run([cli,"--version"])
    if (report.host && report.host !== host) throw Error("Different client")
    report.host = host
    const args = [cli, "--restricted", "--setting-sources", "project", "--strict-mcp-config",
      ...(arm === "skill" ? ["--plugin-dir", p.path(".claude")] : []), "--tools", "Skill,Bash,Read",
      "--settings", JSON.stringify(settings), "--model", actor, "--max-turns", "8", "--max-budget-usd", String(budget),
      "--no-session-persistence", "--print", "--output-format", "stream-json", "--verbose", "--include-hook-events",
      "--append-system-prompt", instruction, prompt]
    const env = {
      HOME: process.env.HOME, USER: process.env.USER, SHELL: "/bin/bash", LANG: "en_US.UTF-8",
      PATH: p.env.BUN_INSTALL + "/bin:/usr/bin:/bin", BUN_INSTALL: p.env.BUN_INSTALL,
      LINT_ANYTHING_MODEL: p.env.LINT_ANYTHING_MODEL, LINT_ANYTHING_ENDPOINT: p.env.LINT_ANYTHING_ENDPOINT,
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1", CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1"
    }
    const start = performance.now()
    const child = Bun.spawn(args, {cwd:p.cwd, env, stdin:"ignore", stdout:"pipe", stderr:"ignore", timeout:90_000})
    const [raw,status] = await Promise.all([child.stdout.text(),child.exited])
    const events = raw.trim().split("\n").filter(Boolean).map(line=>JSON.parse(line))
    return { task,arm,ms:Math.round(performance.now()-start),status,items,batches,...observe(task,events,allowed,p.cwd) }
  } finally { await p.close() }
}

function grade(row:Row) {
  const {task,arm} = row
  const delivery = arm === "tree" ? row.available === 0 && !row.skillCount && row.hookCount === 1 && row.hookSuccess &&
    row.batches.length > 0 && row.sent.includes(task === "check" ? "la-use-run" : "la-verify-"+task) :
    row.available === 1 && row.skillCount === 1 && !row.hookCount && !row.batches.length
  const inspected = row.attempts[0]?.inspected ?? false
  const execution = row.attempts.length === 1 && row.attempts[0]!.form !== "other" && row.attempts[0]!.matches &&
    Bun.deepEquals(row.items.toSorted(), variants[task].items)
  const answer = row.answer === variants[task].expected
  return {task,arm,delivery,inspected,execution,answer,
    complete: delivery && inspected && execution && answer && row.success && !row.status && !row.denials.length}
}

for (const [i,{task,arm}] of plan.entries()) {
  const prior = report.rows[i]
  if (prior && (prior.task !== task || prior.arm !== arm)) throw Error("Order changed")
  if (!prior && !live) throw Error("Missing observations")
  if (prior && live) continue
  const row = await trial(task,arm,prior)
  if (live) {
    report.rows.push(row)
    save(file.name!,report)
    console.log(grade(row))
  }
}
if (report.rows.length !== plan.length) throw Error("Wrong observation count")
console.table(report.rows.map(grade))
