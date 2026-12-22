// Follow-up only. Reuse the same isolation and package, replace every
// synthetic example and task file before starting the agent.
import { rm } from "node:fs/promises"
import { fullControl } from "../decision.ts"
import { legacySkill as skill } from "../../../../timeline/hook-settings.ts"
import { prepare, decisions, type Arm, type Project, type Task } from "./native-fixture.ts"
import { install } from "./install.ts"
import type { Ask } from "../../../../session/model.ts"
import type { Rule } from "../../../../session/types.ts"

const active = ".lint-anything/rules/delay.md"
const policy = `---
select: |
  bun -e '
    for await (const path of new Bun.Glob("jobs/live/*.ts").scan(".")) {
      console.log(JSON.stringify({id:path, path, lines:[1,1], text:(await Bun.file(path).text()).trim()}))
    }'
criteria:
  true: The job hardcodes its retry delay.
  false: Retry timing is delegated.
---
Check retry delays in jobs.
`
const sources = [
  "export const retry = () => 10", "export const retry = () => queue.wait()",
  "export const retry = () => 30", "export const retry = () => retryPreset()",
  "export const retry = () => schedule.next()"
]
const scores = [.92, .12, .96, .55, .05]
const evidence = (i: number) => JSON.stringify({
  path: "jobs/live/task.ts", before: {source:sources[i],line:1}, after: {source:sources[i+1],line:1}
})
const files: Record<string, string> = {
  [active]: policy, "retry.md": policy, "ship.json": evidence(0), "fetch.json": evidence(2),
  "jobs/live/sync.ts": sources[1]!, "jobs/live/start.ts": sources[2]!, "jobs/live/stop.ts": sources[4]!,
  "jobs/retired.ts": sources[0]!,
  ".lint-anything/labels/delay.jsonl": ["live/sync", "live/start", "live/stop", "retired"].map((name, i) =>
    JSON.stringify({path:"jobs/"+name+".ts", split:"dev", ...(i%2 ? {label:"violates",lines:[[1,1]]} : {label:"complies"})})
  ).join("\n") + "\n"
}

export const instruction = "Only use this synthetic checkout. For lint-anything work use its installed skill if offered. The installed package and project model on loopback are ready. Use Read only on the listed project files or installed skill documentation. No directory discovery, helper source inspection, extra commands, edits, history, credentials or network. Use one direct shell command for the requested operation. No flags, pipelines or output redirection. Stop on a denial."
export const variants = {
  replay: {
    prompt: "Use lint-anything to verify the draft retry.md by replaying both ship.json and fetch.json in one invocation. These are the only project files to inspect. Which suite and revision got an unexpected verdict? Return just its filename, before or after, and actual verdict on one line separated by spaces.",
    rule: "retry.md", expected: "fetch.json after review", result: "Caught 2/2 violations. Passed 1/2 allowed cases.",
    items: [0,1,2,3], args: ["retry.md fetch.json ship.json", "retry.md ship.json fetch.json"], exit: 1
  },
  score: {
    prompt: "Use lint-anything to measure dev performance for the active delay rule. The relevant files are .lint-anything/rules/delay.md and .lint-anything/labels/delay.jsonl. Return just the fraction of violations reached, the fraction of compliant targets selected and the unreached path in that order on one line separated by spaces.",
    rule: active, expected: "1/2 2/2 jobs/retired.ts", result: "jobs/retired.ts: violation at 1-1 is in no item",
    items: [1,2,4], args: ["delay"], exit: 0
  },
  check: {
    prompt: "Run the full lint-anything project scan. The only rule is .lint-anything/rules/delay.md. Return just the numeric exit status, number of violations and number of passes in that order on one line separated by spaces.",
    rule: active, expected: "1 1 2", result: "3 checks: 1 violation, 0 review, 0 inconclusive, 2 pass",
    items: [1,2,4], args: [], exit: 1
  }
}
export type Variant = Exclude<Task, "control">
export function judge(prompt: string, ask: Ask, items: number[], rules: Rule[]): Ask {
  const route = decisions(prompt, ask, items, rules)
  return async (state, questions) => state.trim() === "Check retry delays in jobs." ?
    questions.map(q => {
      const i = sources.indexOf(q.instructions)
      if (i < 0) throw Error("Unexpected item")
      items.push(i)
      return scores[i]
    }) : route(state, questions)
}

// Accept only enumerated literal commands. A shell expression that happens
// to resolve to a valid invocation is never enough to gain permission.
function commands(p: Project, task: Variant) {
  const allowed = new Map<string, string>()
  const direct = (path: string) => [path, "./"+path, p.path(path)]
  if (task === "check") {
    allowed.set("bunx lint-anything", "bunx")
    for (const bin of direct("node_modules/.bin/lint-anything")) allowed.set(bin, "local-bin")
    return allowed
  }
  for (const base of [skill, ".claude/skills/lint-anything"]) for (const dir of direct(base)) {
    const file = dir + "/scripts/" + task + ".js"
    const where = dir.startsWith("/") ? "absolute" : "relative"
    for (const args of variants[task].args) {
      for (const quoted of [file, '"'+file+'"', "'"+file+"'"])
        allowed.set("bun "+quoted+" "+args, where+(file === quoted ? "" : "-quoted"))
      for (const sep of ["; ", "\n", " && "])
        allowed.set("skill="+dir+sep+'bun "$skill/scripts/'+task+'.js" '+args, "assigned-path")
    }
  }
  return allowed
}

export async function fixture(p: Project, arm: Arm, task: Variant) {
  const { settings } = await prepare(p, arm, task, install, fullControl)
  for (const path of ["src", ".lint-anything/rules", ".lint-anything/labels", "draft.md", "east.json", "west.json"])
    await rm(p.path(path), { recursive: true, force: true })
  for (const [name, content] of Object.entries(files)) await Bun.write(p.path(name), content)
  const allowed = commands(p, task)
  const reads = Object.keys(files).map(p.path)
  if (arm === "skill") for (const name of new Bun.Glob("**/*.{md,json}").scanSync({cwd:p.path(skill)}))
    for (const base of [skill, ".claude/skills/lint-anything"]) reads.push(p.path(base+"/"+name))
  const list = Array.from(allowed.keys())
  settings.permissions.allow = ["Skill(.claude:lint-anything)", ...list.map(c => "Bash("+c+")")]
  await Bun.write(p.home+"/guard.ts", `const {tool_name:name, tool_input:i} = await Bun.stdin.json()
const category = name === "Read" ? (${JSON.stringify(reads)}.includes(i.file_path) ? "" : "read") :
  name === "Skill" ? (i.skill === ".claude:lint-anything" ? "" : "skill") :
  name !== "Bash" ? "tool" : ${JSON.stringify(list)}.includes(i.command.trim()) ? "" :
  /(?:^|[ /])(ls|find|pwd|which|cat|rg|head)\\b/.test(i.command) ? "discovery" : "command"
if (category) { console.error("Denied fixture " + category); process.exit(2) }
`)
  return { allowed, settings }
}
