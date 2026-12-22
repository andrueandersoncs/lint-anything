// Backfill development worktrees created before the tracked registrations.
// New worktrees inherit the files from Git without running this command.
// Generate just the reviewed commands. Never copy someone's local settings.
import { lstatSync, mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { configs, developmentRun, registrations } from "../timeline/hook-settings.ts"

function definitions(host: string) {
  const ag = host === "antigravity"
  const events = Object.fromEntries(registrations(host).map(([event,script,timeout])=>{
    const handler = {type:"command",command:developmentRun(host,script),timeout}
    return [event, [ag && !event.endsWith("ToolUse") ? handler :
      {...ag && {matcher:".*"},hooks:[handler]}]]
  }))
  return JSON.stringify({[ag ? "lint-anything" : "hooks"]:events},null,2)+"\n"
}

export async function registerWorktrees() {
  const list = (await Bun.$`git -C ${process.cwd()} worktree list --porcelain -z`.quiet()).text().split("\0\0")
  const roots = list.filter(item=>item.startsWith("worktree ") && !item.includes("\0bare\0") &&
    !item.includes("\0prunable ")).map(item=>item.split("\0")[0]!.slice(9))
  const primary = roots[0]
  if (!primary || !lstatSync(join(primary,"dev/hook.ts"),{throwIfNoEntry:false})?.isFile())
    throw Error("Run from a lint-anything clone with the development hook in its primary checkout")
  const added: string[] = []
  for (const root of roots) {
    if (!lstatSync(root,{throwIfNoEntry:false})?.isDirectory()) continue
    const git = await Bun.$`git -C ${root} rev-parse --path-format=absolute --git-common-dir`.quiet()
    if (dirname(git.text().trimEnd()) !== primary) throw Error("Unexpected worktree root")
    for (const [host,name] of Object.entries(configs)) {
      const file = join(root,name)
      const dir = lstatSync(dirname(file),{throwIfNoEntry:false})
      if ((dir && !dir.isDirectory()) || lstatSync(file,{throwIfNoEntry:false})) continue
      // Preserve working changes, including unstaged and staged deletions.
      if ((await Bun.$`git -C ${root} ls-files -- ${name}`.quiet()).text() ||
          (await Bun.$`git -C ${root} cat-file -e ${"HEAD:"+name}`.quiet().nothrow()).exitCode===0) continue
      if (!dir) mkdirSync(dirname(file),{mode:0o700})
      writeFileSync(file,definitions(host),{flag:"wx",mode:0o600})
      added.push(file)
    }
  }
  return {worktrees:roots.length,added}
}

if (import.meta.main) console.log(await registerWorktrees())
