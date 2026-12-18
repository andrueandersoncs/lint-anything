// Execute the frozen pilot programs unchanged. Give each group an isolated
// sibling directory so their relative imports and checkpoint paths still work.
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from "node:fs"
import { here, schedule, tasks } from "./tasks.ts"

const live = Bun.argv[2] === "live"
const root = here("../../../..")
const manifest = await Bun.file(here("freeze.sha256")).text()
for (const line of manifest.trim().split("\n")) {
  const [expected, path] = line.split("  ")
  const bytes = await Bun.file(here(path!)).arrayBuffer()
  if (new Bun.CryptoHasher("sha256").update(bytes).digest("hex") !== expected)
    throw Error("Changed input " + path)
}
const names = ["routing", "authors", "judge", "results"]
const {HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, GEMINI_API_KEY} = process.env
if (live && !GEMINI_API_KEY) throw Error("Missing Gemini configuration")
const env = { HOME, PATH, USER, LOGNAME, TMPDIR, SHELL, LANG, GEMINI_API_KEY:live ? GEMINI_API_KEY : undefined }
let halted = false
async function evaluate(group:string, stage:"authors"|"judge") {
  const data = here("data/" + group)
  const prefix = ".authoring-" + group + "-" + stage + "-"
  if (live && readdirSync(here("../..")).some(name=>name.startsWith(prefix)))
    throw Error("Recover interrupted checkpoints first. See protocol.md for " + prefix)
  const tmp = mkdtempSync(here("../../" + prefix))
  try {
    const records = tasks.filter(t => t.group === group)
    for (const name of ["authors.ts", "judge.ts", "baseline.md", "decision.ts"])
      copyFileSync(here("../"+name),tmp+"/"+name)
    mkdirSync(tmp+"/seed")
    for (const name of ["evidence","learning","order","scope"]) {
      const rule = "/seed/history-" + name + ".md"
      copyFileSync(here(".."+rule), tmp+rule)
    }
    await Bun.write(tmp+"/holdout.ts","export const tasks = " + JSON.stringify(records))
    for (const name of names) {
      const file = "/" + name + ".json"
      if (existsSync(data+file)) copyFileSync(data+file,tmp+file)
    }
    const p = Bun.spawn([process.execPath,"--no-env-file",tmp+"/"+stage+".ts",...(live ? ["live"] : [])],
      {cwd:root,env,stdout:"ignore",stderr:"pipe"})
    const [code,error] = await Promise.all([p.exited,p.stderr.text()])
    if (code) throw Error(group + " " + stage + " " + error.slice(-400))
    if (stage === "authors") {
      const rows = await Bun.file(tmp+"/authors.json").json()
      const failures = rows.filter((r:{failure?:string}) => r.failure==="host").length
      if (live && failures > 1 && !existsSync(data+"/authors.json")) {
        throw Error("Check Claude availability. Host failures in " + group)
      }
    } else if (live && !existsSync(data+"/results.json")) {
      const {usage} = await Bun.file(tmp+"/results.json").json()
      if (usage.unanswered > usage.questions / 100)
        throw Error("Check Gemini availability. Incomplete judgments in " + group)
    }
    console.log(stage, group, "complete")
  } finally {
    if (live) {
      mkdirSync(data,{recursive:true})
      for (const name of stage==="authors" ? names.slice(0,2) : names.slice(2)) {
        const file = "/" + name + ".json"
        if (existsSync(tmp+file)) renameSync(tmp+file,data+file)
      }
    }
    rmSync(tmp,{recursive:true,force:true})
  }
}
let next = 0
const queue:string[] = []
async function work() {
  while (!halted && next < schedule.length) {
    const group = schedule[next++]!
    try {
      await evaluate(group,"authors")
      queue.push(group)
    } catch (e) { halted = true; throw e }
  }
}
async function judge() {
  while (!halted && (queue.length || pending)) {
    const group = queue.shift()
    if (!group) { await Bun.sleep(100); continue }
    try { await evaluate(group,"judge") } catch (e) { halted = true; throw e }
  }
}
let pending = 3
const done = await Promise.allSettled(Array.from({length:3},()=>work().finally(()=>pending--))
  .concat(Array.from({length:3},judge)))
for (const result of done) if(result.status==="rejected") throw result.reason
