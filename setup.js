// Opt-in project setup only. Never run during package installation or linting.
import { appendFile, link, lstat, mkdir, open, readlink, rename, unlink } from "node:fs/promises"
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

// Seed ordinary editable rules once. Package entries are explicit so a
// development checkout cannot accidentally export project-specific policies.
async function seedRules() {
  const root = dirname(dirname(skill))
  const { files } = await Bun.file(root + "/package.json").json()
  const paths = files.filter(name => /^\.lint-anything\/(?:session\/[a-z0-9-]+\.md|examples\/session\/[a-z0-9-]+\.json)$/.test(name))
  if (!paths.length) throw Error("missing packaged session rules")
  for (const dir of [".lint-anything", ".lint-anything/session", ".lint-anything/examples", ".lint-anything/examples/session"]) {
    const item = await existing(dir)
    if (item && !item.isDirectory()) throw Error("expected a directory at " + dir)
    if (!item) await mkdir(dir)
  }
  const additions = []
  for (const name of paths) {
    const source = root + "/" + name
    if (!(await existing(source))?.isFile()) throw Error("missing packaged rule or example " + name)
    const current = await existing(name)
    if (current && !current.isFile()) throw Error("expected a file at " + name)
    if (!current) additions.push([source, name])
  }
  // Examples and routing conditions come first. Never replace a local
  // revision, even if another setup process wins the race.
  for (const [source, name] of additions) {
    const tmp = name + "." + crypto.randomUUID()
    const file = await open(tmp, "wx")
    try {
      try { await file.writeFile(await Bun.file(source).bytes()) }
      finally { await file.close() }
      await link(tmp, name)
    } finally { await unlink(tmp) }
  }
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

  const file = Bun.file(config)
  const settings = await file.exists() ? await file.json() : {}
  const before = JSON.stringify(settings)
  configure(settings, agent, remove)
  if (!remove) {
    await seedRules()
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
  if (ours) await unlink(link)
  if (remove) {
    console.log(`Removed lint-anything hooks from ${config}. Rules, local data and cache exclusions stay in place.`)
    return
  }
  console.log(`Installed session rules in .lint-anything/session/. Review the hooks in ${config}, trust them in your agent and start a new local session.`)
  console.log(`Include ${config}, .lint-anything/session/ and .lint-anything/examples/session/ in version control for new worktrees. Hooks use the local installation first, then the primary checkout’s package.`)
  console.log("Hooks send prompts, recent excerpts, operation summaries, results, final messages and rule summaries to your configured decision model. Reviews can also send examples and cited guides.")
  console.log("Hooks keep private session evidence, feedback and code samples locally. Session text, file paths and code previews can include secrets without redaction. Keep sensitive information out of prompts and selectors.")
  console.log("Policies run shell commands and send selected items to your configured model. Review them before use.")
  console.log(`Optional: ask your agent to “Learn from past sessions” and follow ${skill}/references/session.md. No historical import runs during setup. Approve the checkout, dates, exports and sharing your messages with your agent and decision model first. Final replies, operation summaries and outcomes require separate approval.`)
}

setup().catch(error => {
  console.error("Setup failed:", error.message)
  process.exitCode = 1
})
