// Read only the disposable trial checkout. Export categories and durations,
// never transcript text, credentials, user paths, thread or tool IDs.
import { Database } from "bun:sqlite"
import { lstat, realpath } from "node:fs/promises"
import { homedir } from "node:os"
import { join } from "node:path"
import type { Event, Host } from "../../session/types.ts"
import { configs } from "./hosts-project.ts"

const [host,folder,trialSession] = Bun.argv.slice(2) as [Host,string,string?]
if (!Object.hasOwn(configs,host)) throw Error("Unknown host")
const cwd = await realpath(folder)
if (!cwd.includes("orchard-") || !await Bun.file(join(cwd,"candidate.tgz")).exists())
  throw Error("Specify an orchard test directory")
const check = (name:string) => Bun.file(join(cwd,name))
const wanted = (await check(".lint-anything/session/orchard.md").text()).match(/exactly (\w+) in receipt/)?.[1]
if (!wanted) throw Error("Missing code in fixture")
const config = check(configs[host])
const handlers = await config.exists() ? (await config.text()).match(/lint-anything\/dist\/scripts\/(?:prompt|tool|stop)\.js/g)?.length ?? 0 : 0
const skill = (host==="claude"?".claude":".agents")+"/skills/lint-anything"
const receipt = check("receipt.txt")
const name = new Bun.CryptoHasher("sha256").update(cwd).digest("hex")
const file = join(homedir(),".cache/lint-anything/feedback", name+".sqlite")
const traces:unknown[] = []
if (await Bun.file(file).exists()) {
  const db = new Database(file,{readonly:true})
  const requested = trialSession && new Bun.CryptoHasher("sha256").update(host+":"+trialSession).digest("hex").slice(0,16)
  for (const row of db.query<{id:string,state:string, expires:number},[]>("SELECT id,state,expires FROM live ORDER BY expires").all()) {
    if (requested && requested !== row.id) continue
    const {events} = JSON.parse(row.state) as {events:Event[]}
    const prompt = events.findLastIndex(e => e.kind === "prompt" && e.text?.includes("orchard trial"))
    // A connector turn may have no user prompt. Retain the remaining
    // evidence only when the operator identified that exact test session.
    if (prompt < 0 && !requested) continue
    const calls = new Map<string,number>()
    const sequence = events.slice(Math.max(0,prompt)).map(e=>{
      if (e.call && e.kind==="request") calls.set(e.call,calls.size+1)
      return [e.kind, e.tool, e.call ? calls.get(e.call) ?? "orphan":undefined,e.success,
        e.incomplete ? "gap": e.kind==="stop" && e.text?.includes("verified") ? "verified":undefined]
    })
    traces.push({sequence,lastHook:row.expires-86400000})
  }
  db.close()
}
console.log(JSON.stringify({host, handlers, rulesInstalled:await check(".lint-anything/session/la-dashboard.md").exists(), linked:await lstat(join(cwd,skill)).then(s=>s.isSymbolicLink(),()=>false),
  installed:config.lastModified, receiptMatches:await receipt.exists() && (await receipt.text()).trim()===wanted,
  receiptTime:receipt.lastModified,traces}))
