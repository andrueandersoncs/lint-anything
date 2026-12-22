// A consumer installs once, shares the settings and rules in Git and
// creates a second worktree with neither setup nor node_modules in it.
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { mkdir, rename } from "node:fs/promises"
import { join } from "node:path"
import { Database } from "bun:sqlite"
import { configs, pkg, project } from "../hosts-project.ts"
import { previousRun, registrations, run } from "../../../timeline/hook-settings.ts"
import { installedHooks } from "../../../timeline/trace-health.ts"

const original = process.cwd()
const p = await project("codex",undefined,async (_,qs)=>qs.map(q=>q.instructions.startsWith("Match [ready]") ? 1 : 0))
const linked = join(p.home,"linked checkout")
const git = (...args:string[])=>p.run(["git",...args])
try {
  const hosts = ["codex","claude","antigravity"] as const
  for (const host of hosts) {
    const current = p.path(configs[host])
    const custom = {type:"command",command:"echo user-owned"}
    const stop = [custom,{type:"command",command:previousRun(host,"stop")}]
    await Bun.write(current,JSON.stringify(host==="antigravity" ? {"lint-anything":{Stop:stop}} : {hooks:{Stop:[{hooks:stop}]}}))
    for (let i=0;i<2;i++) await p.run([process.execPath,pkg+"/setup.js",host])
    const body = await Bun.file(current).text()
    const groups = JSON.parse(body)[host==="antigravity"?"lint-anything":"hooks"].Stop
    assert.deepEqual(groups.flatMap((g:any)=>g.hooks??[g]).map((h:any)=>h.command),[custom.command,run(host,"stop")])
  }
  await git("add","--force","--",".gitignore",".lint-anything/session",".lint-anything/examples",...Object.values(configs))
  await git("-c","core.hooksPath=/dev/null","-c","user.name=Fixture","-c","user.email=fixture@example.invalid",
    "commit","--quiet","--no-gpg-sign","-m","fixture")
  await git("worktree","add","--quiet","--detach",linked,"HEAD")
  process.chdir(linked)
  assert(!existsSync("node_modules"))
  const verify = (available:boolean) => {
    for(const installation of installedHooks()) {
      assert.equal(installation.hooks.length,registrations(installation.host).length)
      assert(installation.hooks.every(h=>h.configured && h.available===available))
    }
  }
  verify(true)
  const file = ".lint-anything/session/ready.md"
  await Bun.write(file,(await Bun.file(file).text()).split("\n---\n")[0]+"\n---\nFollow the linked checkout rule.")
  const nested = join(linked,"nested directory")
  await mkdir(nested)
  const fire = async(host:typeof hosts[number])=>{
    const ag = host==="antigravity"
    const name = ag?"PreInvocation":"UserPromptSubmit"
    const config = await Bun.file(configs[host]).json()
    const [entry] = config[ag?"lint-anything":"hooks"][name]
    const input = ag ? {hookEventName:name,conversationId:host,lastUserInput:"Open a PR",initialNumSteps:1,invocationNum:0} :
      {hook_event_name:name,session_id:host,turn_id:"one",prompt:"Open a PR"}
    const child = Bun.spawn(["sh","-c",(entry.hooks?.[0]??entry).command], {cwd:nested,env:p.env,
      stdin:new Blob([JSON.stringify(input)]), stdout:"pipe",stderr:"pipe", timeout:15000})
    const [code,stdout,stderr] = await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
    assert.equal(code,0,stderr)
    assert.match(stdout,/Follow the linked checkout rule/,host)
  }
  for(const host of hosts) await fire(host)
  const ledger = ".lint-anything/cache/session-impact.sqlite"
  assert(!existsSync(p.path(ledger)))
  using db = new Database(ledger,{readonly:true})
  assert.deepEqual(db.query("select count(*) from impact where kind='match' and sent=1").values(),[[3]])
  await rename(p.path(pkg),p.path("disabled"))
  verify(false)
  await mkdir("node_modules/@andrueandersoncs",{recursive:true})
  await rename(p.path("disabled"),pkg)
  verify(true)
  console.log("All three packaged registrations inherited. Worktree rules and counters stayed local.")
} finally {
  process.chdir(original)
  await p.close()
}
