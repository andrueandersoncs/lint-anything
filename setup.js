// Opt-in project setup only. Never run during package installation or linting.
import { appendFile, lstat, mkdir, open, readlink, rename, symlink, unlink } from "node:fs/promises"
import { dirname, relative } from "node:path"

import { configs, installedCommands, registrations, run, skill } from "./timeline/hook-settings.ts"

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value)
const existing = path => lstat(path).catch(error => {
  if (error.code !== "ENOENT") throw error
})

// Recognize only commands we installed. In particular a hand-written handler
// invoking the package with extra options belongs to its author.
function configure(settings, agent, remove) {
  const ag = agent === "antigravity"
  const key = ag ? "lint-anything" : "hooks"
  if (!isObject(settings) || (key in settings && !isObject(settings[key]))) throw new Error(`unexpected settings in ${configs[agent]}`)
  const events = settings[key] ?? {}
  for (const [name, script, timeout] of registrations(agent)) {
    if (name in events && !Array.isArray(events[name])) throw new Error(`unexpected ${name} hooks in ${configs[agent]}`)
    const grouped = !ag || name.endsWith("ToolUse")
    const command = run(agent, script)
    const owned = installedCommands(agent,script)
    const keep = hook => !owned.has(hook?.command)
    const groups = (events[name] ?? []).flatMap(group => {
      if (!grouped) return keep(group) ? [group] : []
      if (!Array.isArray(group?.hooks) || group.hooks.every(keep)) return [group]
      const hooks = group.hooks.filter(keep)
      return hooks.length ? [{ ...group, hooks }] : []
    })
    const handler = { type: "command", command, timeout }
    if (!remove) groups.push(grouped ? { ...(ag && { matcher: ".*" }), hooks: [handler] } : handler)
    if (groups.length) events[name] = groups
    else if (events[name]?.length) delete events[name]
  }
  if (Object.keys(events).length) settings[key] = events
  else if (remove) delete settings[key]
}

async function otherHostNeedsSkill(agent) {
  if (agent === "claude") return false
  const other = agent === "codex" ? "antigravity" : "codex"
  const config = Bun.file(configs[other])
  if (!await config.exists()) return false
  const settings = await config.json()
  const before = JSON.stringify(settings)
  configure(settings, other, true)
  return before !== JSON.stringify(settings)
}

async function setup() {
  const [agent, action, ...extra] = Bun.argv.slice(2)
  if (!Object.hasOwn(configs, agent) || (action !== undefined && action !== "remove") || extra.length)
    throw new Error("choose codex, claude or antigravity, optionally followed by remove")
  const remove = action === "remove"
  const root = await Bun.$`git rev-parse --show-prefix`.quiet().nothrow()
  if (root.exitCode !== 0 || root.text().trim()) throw new Error("run setup at the root of a trusted Git repository")
  if (!remove) for (const script of ["stop", "check", "confirm", "prompt", "tool", "candidates", "replay", "review", "review-session", "history"]) {
    if (!await Bun.file(`${skill}/scripts/${script}.js`).exists()) throw new Error("install the built package in this project first")
  }

  const config = configs[agent]
  const link = agent === "claude" ? ".claude/skills/lint-anything" : ".agents/skills/lint-anything"
  const target = relative(dirname(link), skill)
  for (const path of [dirname(config), dirname(dirname(link)), dirname(link), config, ".gitignore"]) {
    if ((await existing(path))?.isSymbolicLink()) throw new Error(`refusing to modify symlink ${path}`)
  }
  const current = await existing(link)
  const ours = current?.isSymbolicLink() && await readlink(link) === target
  if (!remove && current && !ours) throw new Error(`${link} already exists. Move it aside or use it manually.`)

  const file = Bun.file(config)
  const settings = await file.exists() ? await file.json() : {}
  const before = JSON.stringify(settings)
  configure(settings, agent, remove)
  if (!remove) {
    if (!current) {
      await mkdir(dirname(link), { recursive: true })
      await symlink(target, link, "dir")
    }
    const ignore = Bun.file(".gitignore")
    const rules = await ignore.exists() ? await ignore.text() : ""
    if (!/^\/?\.lint-anything\/cache\/?\r?$/m.test(rules))
      await appendFile(".gitignore", `${rules && !rules.endsWith("\n") ? "\n" : ""}/.lint-anything/cache/\n`)
  }
  if (JSON.stringify(settings) !== before) {
    const temporary = config + "." + crypto.randomUUID()
    const mode = ((await existing(config))?.mode ?? 0o600) & 0o777
    await mkdir(dirname(config), { recursive: true })
    // Reserve the file privately before writing any existing host settings.
    const output = await open(temporary, "wx", 0o600)
    try {
      try {
        await output.writeFile(JSON.stringify(settings, null, 2) + "\n")
        await output.chmod(mode)
      } finally {
        await output.close()
      }
      await rename(temporary, config)
    } finally {
      await unlink(temporary).catch(() => {})
    }
  }
  if (remove) {
    if (ours && !await otherHostNeedsSkill(agent)) await unlink(link)
    console.log(`Removed lint-anything hooks from ${config}. Rules, local data and cache exclusions stay in place.`)
    return
  }
  console.log(`Linked ${link}. Review the hooks in ${config}, trust them in your agent and start a new local session.`)
  console.log("Hooks send prompts, recent excerpts, operation summaries, results, final messages and rule summaries to your configured decision model. Reviews can also send examples and cited guides.")
  console.log("Hooks keep private session evidence, feedback and code samples locally. Session text can include secrets without redaction. Keep sensitive information out of prompts and selectors.")
  console.log("Policies run shell commands and send selected items to your configured model. Review them before use.")
  console.log('Optional: ask your agent to “Learn from past sessions” and follow references/session.md. No historical import runs during setup. Approve the checkout, dates, exports and sharing your messages with your agent and decision model first. Final replies, operation summaries and outcomes require separate approval.')
}

setup().catch(error => {
  console.error("Setup failed:", error.message)
  process.exitCode = 1
})
