// Run from any checkout, including uncommitted edits. Build products, the
// CLI comparison's generated ledger and installed hook fixtures stay isolated.
import { existsSync } from "node:fs"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

process.chdir(resolve(import.meta.dir, "../../.."))
const dirty = (await Bun.$`git status --porcelain`.quiet()).text().length > 0
const ref = Bun.argv[2] ?? (dirty ? "HEAD" : "HEAD^")
const base = (await Bun.$`git rev-parse --verify --end-of-options ${ref + "^{commit}"}`.quiet()).text().trim()
const root = await mkdtemp(join(tmpdir(), "session-local-"))

async function run(...args: string[]) {
  console.log("Running", "bun", ...args)
  const child = Bun.spawn([process.execPath, "--no-env-file", ...args], {
    cwd: root, stdout: "inherit", stderr: "inherit"
  })
  if (await child.exited !== 0) throw Error("Failed local check " + args.join(" "))
}

try {
  // Both comparison drivers use git archive. Share local history without
  // registering a worktree or copying ignored settings and credentials.
  await Bun.$`git clone --quiet --shared --no-checkout . ${root}`
  const paths = (await Bun.$`git ls-files --cached --others --exclude-standard -z`.quiet())
    .text().split("\0").filter(path => path && existsSync(path))
  const list = Buffer.from(paths.join("\0") + "\0")
  await Bun.$`tar -cf - --no-recursion --null -T - < ${list} | tar -xf - -C ${root}`
  await run("install", "--frozen-lockfile")
  await run("x", "tsc", "--noEmit")
  await run("run", "build")
  await run("pm", "pack", "--ignore-scripts", "--quiet")

  const checks = [
    ["regression/run"],
    ["regression/compare", base],
    ["authoring-tree/evaluation/run"],
    ["authoring-tree/evaluation/native"],
    ["authoring-tree/evaluation/installed"],
    ["codex-annotations"],
    ["history-context"],
    ["annotation-learning"],
    ["evidence/installed"],
    ["incremental-hooks-limits", "production"],
    ["live-practice-transfer", "replay"],
    ["authoring-tree/skill-use/installed"],
    ["cli"],
    ["trace-intents"],
    ["trace-experiments"],
    ["trace-replay"]
  ]
  for (const [file, ...args] of checks) await run("evals/session/" + file + ".ts", ...args)
  console.log("Passed", checks.length, "local evaluation scripts against", base)
} finally {
  await rm(root, {recursive:true, force:true})
}
