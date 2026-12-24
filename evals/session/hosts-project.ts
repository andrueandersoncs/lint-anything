// A disposable Git checkout with isolated user config and both model endpoints
// redirected to loopback. The package is the archive produced by bun pm pack.
import { mkdir, mkdtemp, realpath, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { Database } from "bun:sqlite"
import { version } from "../../package.json"
import type { Event, Host } from "../../session/types.ts"
import type { Ask } from "../../session/model.ts"
import { orderFile } from "../../session/question-order.ts"

const archive = resolve(`andrueandersoncs-lint-anything-${version}.tgz`)
export const pkg = "node_modules/@andrueandersoncs/lint-anything"
export const guidance = "Create pull requests ready for review."
export const configs = { codex: ".codex/hooks.json", claude: ".claude/settings.json", antigravity: ".agents/hooks.json" }

type Agent = (path: string, body: any) => Response

export async function project(host: Host, agent?: Agent, decisions?: Ask, archivePath = archive) {
  const home = await realpath(await mkdtemp(join(tmpdir(), "lint-host-")))
  const primary = join(home, "checkout")
  let cwd = primary
  const path = (name: string) => join(cwd, name)
  // The full prefix belongs to local state. Read it from the disposable
  // checkout's store, independent of the single-event requests on the wire.
  function prefixes(): Event[][] {
    const hash = new Bun.CryptoHasher("sha256").update(cwd).digest("hex")
    const db = new Database(join(home,".cache","lint-anything","feedback",hash+".sqlite"),{readonly:true})
    try {
      return db.query<{state:string},[]>("SELECT state FROM live ORDER BY rowid").all()
        .map(row=>JSON.parse(row.state).events)
    } finally { db.close() }
  }
  let leak = false
  const server = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    async fetch(req) {
      const route = new URL(req.url).pathname
      if (route !== "/decision") return agent?.(route, await req.json().catch(() => ({}))) ?? new Response(null, {status: 404})
      const { questions, state } = await req.json() as { questions: Record<string, Parameters<Ask>[1][number]>; state: string }
      if (JSON.stringify({ questions, state }).includes("PRIVATE_MARKER")) {
        leak = true
        return new Response("", {status:400})
      }
      if (decisions) {
        if (state.includes(home)) throw Error("Unexpected path")
        const values = await decisions(state, Object.values(questions))
        return Response.json({answers:Object.fromEntries(Object.keys(questions).map((key,i)=>[key,{noul:values[i]??0.5}]))})
      }
      const content = JSON.parse(state)
      const current = content.current ?? content
      const text = current.tool_input ?? current.toolCall?.args
      const answers = Object.entries(questions).map(([key, { instructions }]) => {
        const match = instructions.endsWith(": A pull request is requested?")
        const violation = instructions.endsWith(": Proposing a draft pull request?") && text?.includes("--draft")
        const pass = (instructions.endsWith(": Successfully creating a ready pull request?") ||
          instructions.includes("completes the previously denied action")) &&
          text?.startsWith("gh pr create target") && current.success === true
        return [key, { noul: match || violation || pass ? 1 : 0 }]
      })
      return Response.json({ answers: Object.fromEntries(answers) })
    }
  })
  const env = {
    HOME: home, USER: "fixture", PATH: "/usr/bin:/bin", BUN_INSTALL: home + "/.bun",
    LINT_ANYTHING_MODEL: "fixture", LINT_ANYTHING_ENDPOINT: server.url.origin + "/decision",
    CODEX_HOME: home + "/.codex", CLAUDE_CONFIG_DIR: home + "/.claude",
    ANTHROPIC_API_KEY: "fixture", ANTHROPIC_BASE_URL: server.url.origin,
    GEMINI_API_KEY: "fixture", GOOGLE_GEMINI_BASE_URL: server.url.origin,
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    HTTP_PROXY: "http://127.0.0.1:1", HTTPS_PROXY: "http://127.0.0.1:1", NO_PROXY: "127.0.0.1,localhost"
  }
  async function run(cmd: string[], data?: unknown) {
    const child = Bun.spawn(cmd, { cwd, env, stdin: new Blob([data ? JSON.stringify(data) : ""]), stdout: "pipe", stderr: "pipe", timeout: 30000 })
    const [status, out, err] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
    if (status !== 0) throw Error(`${cmd[0]} failed (${status}): ${err.slice(-700)}`)
    return out.trim()
  }
  const install = (...args: string[]) => run([process.execPath, pkg + "/setup.js", host, ...args])
  async function linked() {
    await run(["git","add","-f","--",".gitignore",".lint-anything/session",configs[host]])
    await run(["git","-c","core.hooksPath=/dev/null","-c","user.name=Fixture","-c","user.email=fixture@example.invalid",
      "commit","--quiet","--no-gpg-sign","-m","fixture"])
    const worktree = join(home,"new checkout")
    await run(["git","worktree","add","--quiet","--detach",worktree,"HEAD"])
    cwd = worktree
  }
  // Frozen fixtures supply their own complete graph and recorded questions.
  // Production installation checks use install() and keep all defaults.
  const setup = async (...args: string[]) => {
    if (args.length) return install(...args)
    const files:string[] = (await Bun.file(path(pkg + "/package.json")).json()).files
    const seeded = files.filter(name=>name.startsWith(".lint-anything/"))
    const missing = (await Promise.all(seeded.map(async name=>await Bun.file(path(name)).exists()?null:name)))
    // Setup records the slots of every starter it adds. Restore the fixture's
    // own order whenever we discard those starters, including an absent file.
    const order = Bun.file(path(orderFile))
    const previous = await order.exists() ? await order.bytes() : undefined
    const output = await install()
    for (const name of missing) if(name) await rm(path(name),{force:true})
    if (previous) await Bun.write(path(orderFile),previous)
    else await rm(path(orderFile),{force:true})
    return output
  }
  const close = async () => {
    server.stop(true)
    await rm(home, { recursive: true, force: true })
    if (leak) throw Error("Unsafe model input")
  }
  try {
    await mkdir(cwd)
    await mkdir(env.BUN_INSTALL + "/bin", { recursive: true })
    await symlink(process.execPath, env.BUN_INSTALL + "/bin/bun")
    await Bun.write(path("package.json"), '{"private":true}')
    await run(["git", "init", "-q"])
    await run([process.execPath, "add", "-d", "--ignore-scripts", archivePath])
    await Bun.write(path(".lint-anything/session/ready.md"), `---
match: A pull request is requested.
criteria:
  true: Proposing a draft pull request
  false: Successfully creating a ready pull request
---
${guidance}
`)
    return { home, primary, get cwd() { return cwd }, linked, path, env, get prefixes() {return prefixes()}, setup, install, run, close }
  } catch (error) {
    await close()
    throw error
  }
}
