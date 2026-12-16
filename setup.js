// Opt-in project setup only. Never run during package installation or linting.
import { appendFile, lstat, mkdir, readlink, symlink } from "node:fs/promises"
import { dirname, relative } from "node:path"

const skill = "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything"
const run = script => `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${skill}/scripts/${script}.js`
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value)
const existing = (path) => lstat(path).catch((error) => {
  if (error.code !== "ENOENT") throw error
})

async function setup() {
  const [agent, ...extra] = Bun.argv.slice(2)
  if (!["codex", "claude"].includes(agent) || extra.length) throw new Error("choose codex or claude")
  const root = await Bun.$`git rev-parse --show-prefix`.quiet().nothrow()
  if (root.exitCode !== 0 || root.text().trim()) throw new Error("run setup at the root of a trusted Git repository")
  for (const script of ["stop", "check", "confirm", "prompt", "candidates", "replay", "review"]) {
    if (!await Bun.file(`${skill}/scripts/${script}.js`).exists()) throw new Error("install the built package in this project first")
  }

  const config = agent === "codex" ? ".codex/hooks.json" : ".claude/settings.json"
  const link = agent === "codex" ? ".agents/skills/lint-anything" : ".claude/skills/lint-anything"
  const target = relative(dirname(link), skill)
  for (const path of [dirname(config), dirname(dirname(link)), dirname(link), config, ".gitignore"]) {
    if ((await existing(path))?.isSymbolicLink()) throw new Error(`refusing to modify symlink ${path}`)
  }
  const current = await existing(link)
  if (current && (!current.isSymbolicLink() || await readlink(link) !== target)) {
    throw new Error(`${link} already exists. Move it aside or use it manually.`)
  }

  const file = Bun.file(config)
  const settings = await file.exists() ? await file.json() : {}
  if (!isObject(settings) || ("hooks" in settings && !isObject(settings.hooks))) {
    throw new Error(`unexpected settings in ${config}`)
  }
  settings.hooks ??= {}
  let changed = false
  for (const [event, script, timeout] of [["Stop", "stop", 120], ["UserPromptSubmit", "prompt", 8], ["SessionStart", "prompt", 8]]) {
    if (event in settings.hooks && !Array.isArray(settings.hooks[event])) throw new Error(`unexpected ${event} hooks in ${config}`)
    const groups = settings.hooks[event] ??= []
    const command = run(script)
    if (groups.some(group => group.hooks?.some(hook => hook.command === command))) continue
    groups.push({ hooks: [{ type: "command", command, timeout }] })
    changed = true
  }
  const ignore = Bun.file(".gitignore")
  const rules = await ignore.exists() ? await ignore.text() : ""

  if (!current) {
    await mkdir(dirname(link), { recursive: true })
    await symlink(target, link, "dir")
  }
  if (!/^\/?\.lint-anything\/cache\/?\r?$/m.test(rules)) {
    await appendFile(".gitignore", `${rules && !rules.endsWith("\n") ? "\n" : ""}/.lint-anything/cache/\n`)
  }
  if (changed) {
    await Bun.write(file, JSON.stringify(settings, null, 2) + "\n")
  }
  console.log(`Linked ${link}. Review the UserPromptSubmit, SessionStart and Stop hooks in ${config} and enable them in a new session.`)
  console.log("The prompt hook sends each message, recent conversation excerpts, active policy summaries and candidate principles to your configured decision model. Reviews can also send examples and cited guides.")
  console.log("For rule details the hooks cache short feedback, session identifiers and samples of flagged and corrected code under ~/.cache/lint-anything/feedback/. Keep sensitive information out of prompts and selectors.")
  console.log("Policies run shell commands and send selected items to your configured model. Review them before use.")
}

setup().catch((error) => {
  console.error("Setup failed:", error.message)
  process.exitCode = 1
})
