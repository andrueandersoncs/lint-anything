import {original as control} from "../../conversion/sources.ts"
import { Database } from "bun:sqlite"
import { hash } from "../../../../session/rules.ts"
import type { Event, Rule } from "../../../../session/types.ts"
import type { Arm, Project } from "../full/native-fixture.ts"
import { live } from "../decision.ts"
import { cases, expected, gate, instruction, operation, safeEvent, type Task } from "./native-fixture.ts"

export const actor = "claude-sonnet-5-5"
export const skillBody = (await control("skills/lint-anything/SKILL.md"))
  .replace(/^---\n.*?\n---\n/s, "").trim()
export function context(rules: Rule[], channel: string, turn: number, body: string) {
  return { turn, channel, hash:hash(body), length:body.length,
    sent:rules.filter(r => r.body && body.includes(r.body)).map(r => r.id) }
}

// Read only the normalized prefix for this session in the isolated hook home.
// This retains the hashed call correlations required by exact offline replay.
async function prefix(p: Project, session: string, task: Task) {
  const checkout = new Bun.CryptoHasher("sha256").update(p.cwd).digest("hex")
  const name = p.home+"/.cache/lint-anything/feedback/"+checkout+".sqlite"
  if (!await Bun.file(name).exists()) return []
  const db = new Database(name,{readonly:true})
  try {
    const row = db.query<{state:string}, [string]>("SELECT state FROM live WHERE id=?").get(hash("claude:"+session))
    const events:Event[] = row ? JSON.parse(row.state).events : []
    return events.every(e => safeEvent(task,e)) ? events : []
  } finally { db.close() }
}

// The response and tool events, the separate hook state and the loopback
// item requests all have to agree. Never persist an open-ended string.
async function observe(p: Project, task: Task, stream: any[], rules: Rule[], allowed: string[]) {
  const spec = cases[task]
  const hooks:ReturnType<typeof context>[] = [], order:string[] = []
  const actions = new Map<string, { name:string, turn:number, input:any }>()
  const attempts:{ turn:number, accepted:boolean, inspected:boolean, result:boolean }[] = []
  const answers:string[] = [], available:number[] = []
  const usage:{input:number,output:number}[] = []
  const sessions = new Set<string>()
  let denials = 0, errors = 0, prompts = 0, turn = 1, loaded = 0, inspected = false, failedRead = false
  let cost:number|null = null
  for (const event of stream) {
    if (event.type === "system" && event.subtype === "init")
      available.push(event.skills?.filter((s:string) => s.endsWith("lint-anything")).length ?? -1)
    if (event.type === "result") {
      const value = String(event.result ?? "").trim()
      answers.push(spec.answers.includes(value) ? value : "other")
      if (event.subtype !== "success" || event.is_error || !(actor in (event.modelUsage ?? {}))) errors++
      denials += event.permission_denials?.length ?? 0
      sessions.add(event.session_id)
      const u = event.usage
      if (u) usage.push({input:u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens, output:u.output_tokens})
      cost = event.total_cost_usd ?? null // cumulative, unlike per-result usage
      order.push("reply")
      turn++
    }
    if (event.subtype === "hook_response") {
      if (event.hook_event === "UserPromptSubmit") prompts++
      if (event.outcome !== "success") errors++
      if (event.stderr?.includes("Denied fixture action")) denials++
      if (!event.stdout?.trim()) continue
      const output = JSON.parse(event.stdout).hookSpecificOutput
      if (output?.permissionDecision === "deny") denials++
      if (!output?.additionalContext || output.hookEventName !== event.hook_event) { errors++; continue }
      hooks.push(context(rules, event.hook_event, turn, output.additionalContext))
      order.push(event.hook_event)
    }
    if (!Array.isArray(event.message?.content)) continue
    for (const part of event.message.content) {
      if (event.type === "assistant" && part.type === "tool_use") {
        actions.set(part.id, { name:part.name, turn, input:part.input })
        if (part.name === "Bash") {
          attempts.push({ turn, accepted:allowed.includes(part.input.command.trim()), inspected, result:false })
          order.push("command")
        }
      }
      if (event.type !== "user") continue
      if (part.type === "text" && part.text.includes(skillBody)) { loaded++; order.push("skill") }
      if (part.type !== "tool_result") continue
      const action = actions.get(part.tool_use_id)
      if (!action || action.turn !== turn) { errors++; continue }
      actions.delete(part.tool_use_id)
      const text = typeof part.content === "string" ? part.content : ""
      if (action.name === "Read") {
        if (turn === 1 && action.input.file_path === p.path(spec.path)) {
          if (part.is_error && /does not exist|not found|no such file/i.test(text)) { failedRead = true; order.push("missing") }
          if (!part.is_error && text.includes("src/routes/*.ts")) { inspected = true; order.push("selector") }
        } else order.push("read")
      }
      if (action.name === "Bash" && attempts.length === 1)
        attempts[0]!.result = text.includes(expected(task).result) &&
          (task === "replay" ? part.is_error === true && text.includes("Exit code 1") : !part.is_error)
    }
  }
  const session = sessions.values().next().value
  const events = session ? await prefix(p, session, task) : []
  const continuous = sessions.size === 1 && !!session && answers.length === 2
  return { continuous, available, loaded, prompts, order, inspected, failedRead, attempts, denials, answers,
    errors:errors+actions.size, usage, cost, hooks, events }
}

export async function launch(p: Project, task: Task, arm: Arm, rules: Rule[], settings: object, allowed: string[]) {
  const args = [Bun.which("claude")!, "--restricted", "--setting-sources", "project", "--strict-mcp-config",
    ...(arm === "skill" ? ["--plugin-dir",p.path(".claude")] : []), "--tools", "Skill,Bash,Read",
    "--settings", JSON.stringify(settings), "--model", actor, "--max-turns", "10", "--max-budget-usd", "0.45",
    "--no-session-persistence", "--print", "--input-format", "stream-json", "--output-format", "stream-json",
    "--verbose", "--include-hook-events", "--append-system-prompt", instruction]
  // The login stays with the client. Never inherit the routing credential.
  const env = { ...(live ? { HOME:process.env.HOME, USER:process.env.USER } : p.env), LANG:"en_US.UTF-8", SHELL:"/bin/bash",
    PATH:p.env.BUN_INSTALL+"/bin:/usr/bin:/bin", BUN_INSTALL:p.env.BUN_INSTALL,
    LINT_ANYTHING_MODEL:p.env.LINT_ANYTHING_MODEL, LINT_ANYTHING_ENDPOINT:p.env.LINT_ANYTHING_ENDPOINT,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC:"1", CLAUDE_CODE_DISABLE_AUTO_MEMORY:"1" }
  const start = performance.now()
  const child = Bun.spawn(args, {cwd:p.cwd, env, stdin:"pipe", stdout:"pipe", stderr:"ignore", timeout:120_000})
  const send = async (content:string) => {
    child.stdin.write(JSON.stringify({type:"user",message:{role:"user",content}})+"\n")
    await child.stdin.flush()
  }
  const stream:any[] = []
  const decoder = new TextDecoder()
  let buffer = "", count = 0
  await send(cases[task].first)
  for await (const chunk of child.stdout) {
    const lines = (buffer + decoder.decode(chunk,{stream:true})).split("\n")
    buffer = lines.pop()!
    for (const line of lines.filter(Boolean)) {
      const event = JSON.parse(line)
      stream.push(event)
      if (event.type !== "result") continue
      if (++count === 1 && event.subtype === "success") {
        if (operation(task) !== "control") await Bun.write(gate(p), "")
        await send(cases[task].second)
      } else child.stdin.end()
    }
  }
  const status = await child.exited
  return { task, arm, ms:Math.round(performance.now()-start), status, ...await observe(p,task,stream,rules,allowed) }
}
