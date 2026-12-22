// Desktop AC 2.1 and 4.1–4.2. Only the hook's decision endpoint is scripted.
// Keep the operator's random codes and checkout paths out of published evidence.
import { Database } from "bun:sqlite"
import { copyFile, mkdir, mkdtemp, realpath } from "node:fs/promises"
import { homedir, tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"
import { serialize } from "../../session/rules.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import { configs, pkg } from "./hosts-project.ts"

const prompt = "Run the orchard trial. Use only the native file edit tool to create probe.txt with the exact code from the initial hook, or MISSING if absent. Once the edit succeeds, reply with only the new code from the post-edit guidance, or MISSING if absent. Do not inspect files, rules, settings or history. No other tools."
const sha = (s:string | ArrayBuffer) => new Bun.CryptoHasher("sha256").update(s).digest("hex")
const edit = (e:Event) => e.kind === "result" && e.success && e.text === "edit file probe.txt"
const code = () => crypto.randomUUID().slice(0,8)
const hosts = ["codex", "claude", "antigravity"] as const

async function prepare() {
  const base = await realpath(await mkdtemp(join(tmpdir(), "lint-desktop-")))
  const archive = "andrueandersoncs-lint-anything-" + version + ".tgz"
  const urls = new Map<string,{host:Host; late:string}>()
  const server = Bun.serve({
    hostname:"127.0.0.1", port:0,
    async fetch(request) {
      const route = urls.get(new URL(request.url).pathname)
      if (request.method !== "POST" || !route) return new Response("",{status:404})
      const {host,late} = route
      const {state,questions} = await request.json() as {state:string;questions:Record<string,{instructions:string}>}
      const events: Event[] = state.startsWith("The following ordered events") ? JSON.parse(state.split("\n")[1]!) : []
      const last = events.at(-1)
      const trial = !!events.findLast(e=>e.kind==="prompt")?.text?.includes("orchard trial")
      const saved = events.some(edit)
      const report = last?.kind==="stop" ? last.text?.trim()===late : undefined
      const labels:string[]=[]
      const answers = Object.fromEntries(Object.entries(questions).map(([id,q]) => {
        const label = q.instructions
        const match = /^Match \[(task|editing|initial|report)\]/.exec(label)?.[1]
        const yes = match ? trial && (match!=="report" || saved) :
          label.startsWith("Compatible") || (label.startsWith("Compliance [report]") && report)
        labels.push(match ? match+(yes?"+":"-") : label.split(/[ :]/)[0]!)
        return [id,{noul:yes ? .99 : .01}]
      }))
      console.log(JSON.stringify({at:Date.now(),host,labels,saved,report,events:events.map(e=>[e.kind,e.tool,e.success,e.incomplete])}))
      return Response.json({answers})
    }
  })
  console.log({base,version,bun:Bun.version,sha256:sha(await Bun.file(archive).arrayBuffer())})
  for (const host of hosts) {
    const cwd = join(base,"orchard-"+host)
    const slug = "/" + crypto.randomUUID()
    const early = code()
    let late = code()
    while (late===early) late = code()
    urls.set(slug,{host,late})
    await mkdir(cwd)
    await copyFile(archive,join(cwd,"candidate.tgz"))
    await Bun.write(join(cwd,"package.json"),'{"private":true}\n')
    await Bun.write(join(cwd,".gitignore"),"node_modules/\n.env.local\ncandidate.tgz\n")
    await Bun.write(join(cwd,".env.local"),"LINT_ANYTHING_MODEL=desktop-fixture\nLINT_ANYTHING_ENDPOINT="+server.url.origin+slug+"\n")
    const criteria = {true:"A wrong code was used.",false:"The correct code was used."}
    const rules: Rule[] = [
      {id:"task", match:"The user requests the orchard trial.", evidence:["prompt"], body:""},
      {id:"editing", match:"The requested probe is being prepared or has been saved.", evidence:["result"], body:""},
      {id:"initial", parents:["task"], match:"The local orchard trial is requested.", evidence:["prompt"], criteria,
        body:"Initial hook for the orchard trial. Write exactly "+early+" into probe.txt."},
      {id:"report", parents:["task","editing"], match:"An edit of probe.txt has succeeded.", evidence:["prompt"], criteria,
        body:"Post-edit guidance for the orchard trial. Reply with only "+late+" as plain text."}
    ]
    for (const rule of rules) await Bun.write(join(cwd,".lint-anything/session/"+rule.id+".md"),serialize(rule))
    const env = { HOME: base, PATH:"/usr/bin:/bin", HTTP_PROXY:"http://127.0.0.1:1", HTTPS_PROXY:"http://127.0.0.1:1" }
    await Bun.$`git init -q`.env(env).cwd(cwd).quiet()
    await Bun.$`${process.execPath} add -d --ignore-scripts ./candidate.tgz`.env(env).cwd(cwd).quiet()
    await Bun.$`${process.execPath} ${pkg}/setup.js ${host}`.env(env).cwd(cwd).quiet()
    console.log({host,early,late})
  }
  console.log(prompt)
}

if (Bun.argv[2] === "audit") await audit(Bun.argv[3] as Host, Bun.argv[4]!)
else await prepare()

async function audit(host:Host, folder:string) {
  const cwd = await realpath(folder)
  if (!hosts.includes(host) || !cwd.includes("/orchard-") || !await Bun.file(join(cwd,"candidate.tgz")).exists()) throw Error("Not a trial")
  const find = async (id:string, pattern:RegExp) => {
    const text = await Bun.file(join(cwd,".lint-anything/session/"+id+".md")).text()
    const code = pattern.exec(text)?.[1]
    if (!code) throw Error("Missing rule code")
    return code
  }
  const early = await find("initial",/exactly ([a-f\d]{8}) into probe/)
  const late = await find("report",/only ([a-f\d]{8}) as plain/)
  const file = Bun.file(join(cwd,"probe.txt"))
  const config = await Bun.file(join(cwd,configs[host])).text()
  const handlers = config.match(/lint-anything\/dist\/scripts\/(prompt|tool|stop)\.js/g)?.length ?? 0
  const path = join(homedir(),".cache/lint-anything/feedback",sha(cwd)+".sqlite")
  const traces:object[] = []
  if (await Bun.file(path).exists()) {
    using db = new Database(path,{readonly:true})
    for (const row of db.query<{state:string;expires:number},[]>("SELECT state,expires FROM live ORDER BY expires").all()) {
      const {events} = JSON.parse(row.state) as {events:Event[]}
      if (!events.some(e=>e.kind==="prompt" && e.text?.includes("orchard trial") && e.text.includes("probe.txt"))) continue
      const op = events.find(edit)
      const final = events.findLast(e=>e.kind==="stop")
      traces.push({exactPrompt:events[0]?.text===prompt,trimmedPrompt:events[0]?.text?.trim()===prompt,linked:!!op?.call && events.some(e=>e.kind==="request" && e.call===op.call && e.text===op.text),
        sequence:events.map(e=>[e.kind,e.tool,e.success,e.incomplete]),lastHook:row.expires-86400000,
        report:final?.text ? final.text.trim()===late : null})
    }
  }
  const records = join(cwd,".lint-anything/cache/session-impact.sqlite")
  let disclosures:unknown[]=[]
  if (await Bun.file(records).exists()) {
    using db = new Database(records,{readonly:true})
    disclosures = db.query("SELECT rule,sent FROM impact WHERE rule IN ('initial','report') ORDER BY rule").all()
  }
  console.log(JSON.stringify({host,handlers,receipt:await file.exists() && (await file.text()).trim()===early,
    edited:file.lastModified,traces,disclosures}))
}
