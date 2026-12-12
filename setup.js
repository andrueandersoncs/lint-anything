// Opt-in project setup only. Never run during package installation or linting.
import { appendFile, lstat, mkdir, readlink, symlink } from "node:fs/promises"
import { dirname, relative } from "node:path"

const skill = "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything"
const command = `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${skill}/scripts/stop.js`
const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value)
const existing = (path) => lstat(path).catch((error) => {
  if (error.code !== "ENOENT") throw error
})

async function setup() {
  const [agent, ...extra] = Bun.argv.slice(2)
  if (!["codex", "claude"].includes(agent) || extra.length) throw new Error("choose codex or claude")
  const root = await Bun.$`git rev-parse --show-prefix`.quiet().nothrow()
  if (root.exitCode !== 0 || root.text().trim()) throw new Error("run setup at the root of a trusted Git repository")
  if (!(await Bun.file(`${skill}/scripts/replay.js`).exists())) throw new Error("install the built package in this project first")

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
  if ("Stop" in settings.hooks && !Array.isArray(settings.hooks.Stop)) throw new Error(`unexpected Stop hooks in ${config}`)
  const groups = settings.hooks.Stop ??= []
  const installed = groups.some((group) => group.hooks?.some((hook) => hook.command === command))
  const ignore = Bun.file(".gitignore")
  const rules = await ignore.exists() ? await ignore.text() : ""

  if (!current) {
    await mkdir(dirname(link), { recursive: true })
    await symlink(target, link, "dir")
  }
  if (!/^\/?\.lint-anything\/cache\/?\r?$/m.test(rules)) {
    await appendFile(".gitignore", `${rules && !rules.endsWith("\n") ? "\n" : ""}/.lint-anything/cache/\n`)
  }
  if (!installed) {
    groups.push({ hooks: [{ type: "command", command, timeout: 120 }] })
    await Bun.write(file, JSON.stringify(settings, null, 2) + "\n")
  }
  console.log(`Linked ${link}. Review the Stop hook in ${config} and enable it in a new session.`)
  console.log("Policies run shell commands and send selected items to your configured model. Review them before use.")
}

setup().catch((error) => {
  console.error("Setup failed:", error.message)
  process.exitCode = 1
})
