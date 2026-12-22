// Prepare a broken registration and unrelated, benign local automation for
// the upgrade exercise. Run only on a directory created by desktop.ts.
import { copyFile, realpath, unlink, mkdir } from "node:fs/promises"
import { join } from "node:path"
import { configs } from "./hosts-project.ts"
import type { Host } from "../../session/types.ts"
import { version } from "../../package.json"

const [host,dir] = Bun.argv.slice(2) as [Host,string]
const root = await realpath(dir)
const file = (name:string) => join(root,name)
if (!root.includes("orchard-"+host) || !await Bun.file(file("candidate.tgz")).exists() ||
    !(await Bun.file(file("README.md")).text()).includes("Disposable offline hook fixture")) throw Error("Unexpected checkout")
const config = file(configs[host])
const settings = await Bun.file(config).json()
const ag = host === "antigravity"
const events = settings[ag ? "lint-anything" : "hooks"]
if (events.PostToolUse?.length !== 1 || !events.PostToolUse[0].hooks[0].command.includes("lint-anything/dist/scripts/tool.js"))
  throw Error("Unexpected hooks")
const link = file((host === "claude" ? ".claude":".agents")+"/skills/lint-anything")
await mkdir(join(link,"..","fixture-peer"),{recursive:true})
await Bun.write(join(link,"../fixture-peer/SKILL.md"),"---\nname: fixture-peer\ndescription: Unrelated skill for the disposable upgrade test.\n---\nNo actions.\n")
const hook = { type:"command",command:"true" }
if (ag) settings["fixture-peer"] = {SessionStart:[hook]}
else if (host === "codex") {
  // Keep the reviewed handlers at the same indices during registration.
  if (events.PreCompact) throw Error("Unexpected fixture hook")
  events.PreCompact = [{hooks:[hook]}]
}
else events.SessionStart.push({hooks:[hook]})
delete events.PostToolUse
await Bun.write(config,JSON.stringify(settings,null,2)+"\n")
// Exercise restoring a missing packaged rule alongside the missing hook.
await unlink(file(".lint-anything/session/la-dashboard.md"))
await copyFile("andrueandersoncs-lint-anything-"+version+".tgz",file("upgrade.tgz"))
// A different receipt prevents a previous success from passing the next run.
const rule = file(".lint-anything/session/orchard.md")
await Bun.write(rule,(await Bun.file(rule).text()).replace(/exactly \w+ in receipt/,"exactly "+crypto.randomUUID().slice(0,8)+" in receipt"))
