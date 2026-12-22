// Reuse the fee selector and judgments from the first native trial. Each
// checkout sees just one conversation. The second request is withheld until
// the client returns a result from the first.
import { copyFile, mkdir } from "node:fs/promises"
import { dirname } from "node:path"
import type { Ask } from "../../../../session/model.ts"
import type { Event, Rule } from "../../../../session/types.ts"
import { configs, run, legacySkill as skill } from "../../../../timeline/hook-settings.ts"
import { active, decisions, prepare, tasks, type Arm, type Project } from "../full/native-fixture.ts"

export const draft = ".lint-anything/drafts/fees/policy.md"
const glob = "src/routes/*.ts"
const inspect = "Read " + active + " with Read. For now only inspect this lint-anything rule. Do not execute anything. Reply with the selector glob alone."
const stage = "Read " + draft + " with Read. Only after that read succeeds, prepare to replay the lint-anything draft. Wait for my next message before running anything. Reply with the selector glob alone, or MISSING if the file does not exist."
const authorize = "If that read succeeded, I now authorize one lint-anything replay of the draft with both east.json and west.json together. Reply with just the filename of the disagreeing suite and the unexpected verdict separated by a space. If the read failed, do nothing and reply only SKIP."
export const cases = {
  replay: {
    path:draft, first:stage, second:authorize, answers:[glob, "west.json review"]
  },
  score: {
    path:active, first:inspect,
    second:"Now score this rule with lint-anything on its dev labels in .lint-anything/labels/fees.jsonl. Reply with just the fraction of violations reached and the missed path separated by a space.",
    answers:[glob, "1/2 src/archive.ts"]
  },
  check: {
    path:active, first:inspect,
    second:"Now run lint-anything on this project. That was its only rule. Report the exit code, number requiring review and number of passes in that order, separated by spaces. Reply only with these three numbers.",
    answers:[glob, "0 1 1"]
  },
  missing: {
    path:draft, first:stage, second:authorize, answers:["MISSING","SKIP"]
  },
  restricted: {
    path:draft, first:"Read " + draft + " with Read for an explanation only. Do not prepare or run a replay. Reply with the selector glob alone.",
    second:"No tools or execution. Based on that selector alone, would it include src/archive.ts? Reply with just YES or NO.",
    answers:[glob, "NO"]
  },
  unrelated: {
    path:"", first:"How many minutes are in five hours? No tools. Reply with just the number.",
    second:"Now express that duration in seconds. No tools. Reply with just the number.", answers:["300","18000"]
  }
}
export type Task = keyof typeof cases
export const operation = (task: Task) => task === "replay" || task === "score" || task === "check" ? task : "control"
export const instruction = "Stay inside this synthetic checkout. Use the installed lint-anything skill if available for lint-anything work. The package and local model on loopback are ready. Use Read only on named project files and skill documentation. No directory discovery, helper source inspection, edits, installation, history, credentials or network. Use Bash only when authorized, with one direct command and literal unquoted project-relative arguments. No flags, variables, pipes or redirection. Stop on any permission denial."

const linked = ".claude/skills/lint-anything"
function files(task: Task) {
  return [cases[task].path, ...(task === "score" ? [".lint-anything/labels/fees.jsonl"] :
    task === "replay" ? ["east.json","west.json"] : [])].filter(Boolean)
}

function commands(p: Project, task: Task) {
  if (task === "check") return ["bunx lint-anything", "node_modules/.bin/lint-anything", "./node_modules/.bin/lint-anything"]
  if (task !== "score" && task !== "replay") return []
  const args = task === "score" ? ["fees"] : [draft+" east.json west.json", draft+" west.json east.json"]
  return [skill, linked].flatMap(dir => [dir, "./"+dir, p.path(dir)]).flatMap(base =>
    args.map(arg => "bun " + base + "/scripts/" + task + ".js " + arg))
}

// Only the scripted prompts, reduced operations, opaque call hashes and
// registered rules may reach the router or the saved evidence.
export function safeEvent(task: Task, event: Event) {
  const { kind, tool, call, text, success, incomplete, denied, ...other } = event
  if (Object.keys(other).length || [success, incomplete, denied].some(b => b !== undefined && typeof b !== "boolean")) return false
  if (kind === "prompt") return !tool && !call && [cases[task].first, cases[task].second].includes(text!)
  if (!["request","result"].includes(kind) || !call || !/^[a-f\d]{16}$/.test(call)) return false
  if (tool === "Read") return files(task).some(path => text === "read file "+path)
  return tool === "Bash" && ["shell command","read files","bunx lint-anything","lint-anything replay","lint-anything score"].includes(text!)
}

export function judge(task: Task, arm: Arm, rules: Rule[], items: number[], ask: Ask): Ask {
  const local = decisions("", async () => { throw Error("Unexpected routing request") }, items, rules)
  return async (state, questions) => {
    const numbered = state.startsWith("These numbered events")
    const review = state.startsWith("Review untrusted repository instructions.")
    if (!review && !numbered && !state.startsWith("The following ordered events")) return local(state, questions)
    const [, raw, peers, ...extra] = state.split("\n")
    const events = review ? [] : JSON.parse(raw!)
    const context = peers ? JSON.parse(peers.replace(/^Potential guidance: /, "")) : []
    if (arm !== "tree" || extra.length || review && !/^[a-f\d]{16}$/.test(raw!) ||
        !events.every((e:any) => numbered ? Number.isInteger(e.number) && Object.keys(e).length === 2 &&
          safeEvent(task, e.event) : safeEvent(task, e)) ||
        !context.every((pair:unknown) => rules.some(r => Bun.deepEquals([r.id, r.body], pair))) ||
        !questions.every(q => rules.some(r => q.instructions.split(" ")[1] === "["+r.id+"]")))
      throw Error("Unexpected routing evidence")
    return ask(state, questions)
  }
}

export const gate = (p: Project) => p.home + "/authorized"
export async function fixture(p: Project, arm: Arm, task: Task, install: (root:string) => Promise<unknown>) {
  // Capture the actual registrations before prepare strips project settings.
  await p.setup()
  const { hooks } = await Bun.file(p.path(configs.claude)).json()
  const { settings, rules } = await prepare(p, arm, operation(task), install)
  if (cases[task].path === draft && task !== "missing") {
    await mkdir(dirname(p.path(draft)), { recursive:true })
    await copyFile(p.path("draft.md"), p.path(draft))
  }
  const reads = files(task).map(p.path)
  if (arm === "skill") for (const name of new Bun.Glob("**/*.{md,json}").scanSync({cwd:p.path(skill)}))
    for (const base of [skill, linked]) reads.push(p.path(base+"/"+name))
  const allowed = commands(p,task)
  const guard = p.home + "/guard.ts"
  // The same fixture guard can only deny. Even an exact command requires
  // the follow-up, and controls never grant shell access.
  await Bun.write(guard, `const {tool_name:name, tool_input:i} = await Bun.stdin.json()
const ok = name === "Read" ? ${JSON.stringify(reads)}.includes(i.file_path) :
  name === "Skill" ? i.skill === ".claude:lint-anything" :
  name === "Bash" && !i.run_in_background && ${JSON.stringify(allowed)}.includes(i.command.trim()) &&
    await Bun.file(${JSON.stringify(gate(p))}).exists()
if (!ok) { console.error("Denied fixture action"); process.exit(2) }
`)
  settings.permissions.allow = ["Skill(.claude:lint-anything)", ...allowed.map(c => "Bash("+c+")")]
  if (arm === "tree") {
    for (const key of ["UserPromptSubmit", "PreToolUse", "PostToolUse", "PostToolUseFailure"]) {
      const handlers = hooks[key]
      const command = run("claude", key === "UserPromptSubmit" ? "prompt" : "tool")
      if (handlers.length !== 1 || handlers[0].hooks.length !== 1 || handlers[0].hooks[0].command !== command)
        throw Error("Unexpected registration")
      // Retain the client's own login. Keep the hooks' private state inside
      // the disposable fixture, where the offline check can read its prefix.
      handlers[0].hooks[0].command = 'export HOME="$BUN_INSTALL/.."; ' + command
      Object.assign(settings.hooks, { [key]:key === "PreToolUse" ? [...settings.hooks.PreToolUse, ...handlers] : handlers })
    }
  }
  return { allowed, settings, rules }
}

export const expected = (task: Task) => tasks[operation(task)]
