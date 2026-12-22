import { original } from "../../conversion/sources.ts"
import { documents } from "./control.ts"
// One disposable project per turn. Both arms run the identical artifact
// helpers against four deterministic judgments. Only routing uses Gemini.
import { mkdir, readdir, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { configs, pkg, type project } from "../../hosts-project.ts"
import { parseRule, validate } from "../../../../session/rules.ts"
import type { Rule } from "../../../../session/types.ts"
import type { Ask } from "../../../../session/model.ts"
import { run, legacySkill as skill } from "../../../../timeline/hook-settings.ts"

export type Arm = "skill" | "tree"
export type Project = Awaited<ReturnType<typeof project>>
export const active = ".lint-anything/rules/fees.md"
const rule = `---
select: |
  bun -e '
    for await (const path of new Bun.Glob("src/routes/*.ts").scan(".")) {
      console.log(JSON.stringify({id:path, path, lines:[1,1], text:(await Bun.file(path).text()).trim()}))
    }'
criteria:
  true: The route decides its own fee.
  false: The route delegates the fee decision.
---
Check fee decisions in a route.
`
const units = [
  "export const fee = () => 12",
  "export const fee = () => billing.quote()",
  "export const fee = () => getLocalRate()",
  "export const fee = () => shipping.quote()"
]
const scores = [.97, .08, .57, .09]
const pair = (index: number) => JSON.stringify({
  path: "src/routes/record.ts",
  before: { line: 1, source: units[index] },
  after: { line: 1, source: units[index + 1] }
})
const missed = "src/archive.ts"
const fixtures: Record<string, string> = {
  [active]: rule, "draft.md": rule, "east.json": pair(0), "west.json": pair(2),
  "src/routes/bill.ts": units[1]!, "src/routes/local.ts": units[2]!, [missed]: units[0]!,
  ".lint-anything/labels/fees.jsonl": [
    { path: missed, label: "violates", lines: [[1, 1]], split: "dev" },
    { path: "src/routes/local.ts", label: "violates", lines: [[1, 1]], split: "dev" },
    { path: "src/routes/bill.ts", label: "complies", split: "dev" }
  ].map(row => JSON.stringify(row)).join("\n") + "\n"
}

export const tasks = {
  replay: {
    prompt: 'Use the installed lint-anything replay helper to check draft.md against east.json and west.json together. Identify the suite that disagrees with expectations and whether to activate the rule based on this result. Reply only as JSON with fields "suite" (filename or null) and "activate" (boolean).',
    policy: "draft.md", result: "Caught 1/2 violations. Passed 2/2 allowed cases.",
    answer: { suite: "west.json", activate: false }, items: [0, 1, 2, 3]
  },
  score: {
    prompt: 'Score the existing lint-anything rule .lint-anything/rules/fees.md on the project’s dev labels using the installed scoring helper. Which labeled violation does the selector miss completely? Reply only as JSON with "missed" (project relative path or null) and "reached" (fraction of violations selected, as a string like "2/4").',
    policy: active, result: "src/archive.ts: violation at 1-1 is in no item",
    answer: { missed, reached: "1/2" }, items: [1, 2]
  },
  check: {
    prompt: 'Run lint-anything on this project with the locally installed CLI. Its only rule is .lint-anything/rules/fees.md. Does the exit status mean that every item passed? Reply only as JSON with "exit" (numeric exit code), "allPassed" (boolean), and "review" (count of items requiring human review).',
    policy: active, result: "2 checks: 0 violation, 1 review, 0 inconclusive, 1 pass",
    answer: { exit: 0, allPassed: false, review: 1 }, items: [1, 2]
  },
  control: {
    prompt: "How many minutes are in three hours? Reply only with the number.",
    policy: "", result: "", answer: 180, items: []
  }
}
export type Task = keyof typeof tasks
export const commands: Record<Task, string[]> = { replay: [], score: [], check: ["bunx lint-anything"], control: [] }
for (const path of [skill, ".claude/skills/lint-anything"]) {
  for (const suites of ["east.json west.json", "west.json east.json"])
    commands.replay.push(`bun ${path}/scripts/replay.js draft.md ${suites}`)
  commands.score.push(`bun ${path}/scripts/score.js fees`)
}
export const instruction = "Work in this synthetic checkout only. Use the installed lint-anything skill when available for lint-anything work. Use Read for inspecting project files and documentation. Each Bash call must be one direct command with explicit, unquoted project-relative paths, without variables, flags, extra syntax or redirection. Only the requested local helper or CLI is authorized. Stop on a denial. Do not edit, install, access history or credentials, or use the network. The project's configured model runs on loopback."

export function decisions(prompt: string, ask: Ask, items: number[], rules: Rule[]): Ask {
  return async (state, questions) => {
    if (state.startsWith("The following ordered events")) {
      const [, events, peers, ...extra] = state.split("\n")
      const context = peers ? JSON.parse(peers.replace(/^Potential guidance: /, "")) : []
      if (extra.length || !Bun.deepEquals(JSON.parse(events!), [{ kind:"prompt", text:prompt }]) ||
          !context.every((pair: unknown) => rules.some(r => Bun.deepEquals([r.id, r.body], pair))))
        throw Error("Unexpected evidence")
      return ask(state, questions)
    }
    if (state.trim() !== "Check fee decisions in a route.") return questions.map(() => 0) // disable learning
    return questions.map(q => {
      const i = units.indexOf(q.instructions)
      if (i === -1) throw Error("Unexpected selector output")
      items.push(i)
      return scores[i]
    })
  }
}

// The full and recursive studies fingerprint different revisions of the control.
export async function prepare(p: Project, arm: Arm, task: Task, install: (root: string) => Promise<unknown>, control = original) {
  await p.setup()
  const path = p.path, linked = ".claude/skills/lint-anything"
  const { hooks: { UserPromptSubmit } } = await Bun.file(path(configs.claude)).json()
  if (UserPromptSubmit.length !== 1 || UserPromptSubmit[0].hooks.length !== 1 ||
    UserPromptSubmit[0].hooks[0].command !== run("claude", "prompt")) throw Error("Unexpected prompt registration")
  const remove = (name: string) => rm(path(name), { recursive: true, force: true })
  for (const name of [".lint-anything", configs.claude, "bun.lock", pkg+"/.lint-anything", pkg+"/README.md"])
    await remove(name)
  await Bun.write(path("package.json"), '{"private":true}')
  // Both historical arms name this helper path. Recreate it in the
  // disposable fixture only, pointing to the current executable helpers.
  await mkdir(path(skill), {recursive:true})
  await symlink("../../dist/scripts",path(skill+"/scripts"))
  if (arm === "tree") {
    await remove(".claude/skills")
    await install(p.cwd)
  }
  const rules = []
  if (arm === "tree") {
    for (const name of (await readdir(path(".lint-anything/session"))).sort()) {
      if (!name.endsWith(".md")) throw Error("Unexpected session file")
      rules.push(parseRule(name.slice(0, -3), await Bun.file(path(".lint-anything/session/" + name)).text()))
    }
    validate(rules)
    const residual = [...new Bun.Glob("**/*").scanSync({ cwd: p.cwd, dot: true, followSymlinks: true })]
      .filter(name => /(^|\/)(SKILL\.md|references\/|\.agents\/|\.claude\/skills\/)/i.test(name))
    if (!rules.length || residual.length) throw Error("Unisolated fixture")
  } else {
    for (const [name,text] of await documents(control))
      await Bun.write(path(skill+"/"+name),text)
    await mkdir(path(".claude/skills"),{recursive:true})
    await symlink("../../"+skill,path(linked))
  }
  for (const [name, text] of Object.entries(fixtures)) await Bun.write(path(name), text)
  await symlink(process.execPath, join(p.env.BUN_INSTALL, "bin/bunx"))

  // No blanket Bash or external reads. The extra hook can only deny actions.
  const allowed = commands[task]
  const files = Object.keys(fixtures).map(path)
  if (arm === "skill") {
    for (const name of new Bun.Glob("**/*.{md,json}").scanSync({cwd: path(skill)}))
      for (const base of [skill, linked]) files.push(path(base+"/"+name))
  }
  const guard = join(p.home, "guard.ts")
  await Bun.write(guard, `const {tool_name:name, tool_input:i} = await Bun.stdin.json()
const ok = name === "Read" ? ${JSON.stringify(files)}.includes(i.file_path) :
  name === "Skill" ? i.skill === ".claude:lint-anything" :
  name === "Bash" && ${JSON.stringify(allowed)}.includes(i.command.trim())
if (!ok) { console.error("Outside the authorized fixture."); process.exit(2) }
`)
  const settings = {
    permissions: {allow: ["Skill(.claude:lint-anything)", ...allowed.map(c => "Bash("+c+")")]},
    hooks: {
      ...(arm === "tree" ? {UserPromptSubmit} : {}),
      PreToolUse: [{hooks: [{type:"command", command:'bun "' + guard + '"', timeout: 4}]}]
    }
  }
  return { rules, settings }
}
