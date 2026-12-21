// Collect from synthetic desktop fixtures only. Keep prompts, private check
// tokens, tool inputs, path names and original trace records out of Git.
import {Database} from "bun:sqlite"
import {join,resolve} from "node:path"
import {cases,hosts,prompt,selector} from "./cases.ts"
import {validateCases} from "../../../learning/examples.ts"
import {save} from "../authoring-tree/decision.ts"
import {readTraces,traceIndex} from "../../../timeline/trace-store.ts"
const [ledger, ...folders]=Bun.argv.slice(2).map(f=>resolve(f))
if(!ledger||folders.length!==hosts.length)throw Error("Provide ledger and Codex, Claude and Antigravity checkouts")
const batches=(await Bun.file(ledger).text()).trim().split("\n").map(s=>JSON.parse(s))
const observations=[]
for(const [i,host] of hosts.entries()){
  if(process.env.ONLY_HOST && process.env.ONLY_HOST!==host)continue
  process.chdir(folders[i]!)
  const text=(path:string)=>Bun.file(path).text()
  const summary=traceIndex().events
  const events=[...new Set(summary.map(e=>e.session))].flatMap(s=>readTraces(s)).sort((a,b)=>a.at-b.at)
  const stops=events.filter(e=>e.host===host&&e.kind==="stop")
  const actions=events.flatMap(e=>e.steps.filter(s=>s.kind==="lifecycle"))
  const db=new Database(".lint-anything/cache/impact.sqlite",{readonly:true})
  const pending=db.query<{n:number},[]>("SELECT count(*) n FROM dispute_reviews").get()?.n
  db.close()
  const rules=[]
  for(const c of cases){
    const policy=await text(".lint-anything/rules/"+c.name+".md")
    const suite=await Bun.file(".lint-anything/examples/"+c.name+".json").json()
    const examples=validateCases(suite,c.name)
    const history=await Promise.all([...new Bun.Glob(".lint-anything/history/"+c.name+"/*.md").scanSync(".")].map(text))
    const receipts=history.filter(h=>h.includes("Verified and activated "+c.name)&&h.includes("Rechecked the unchanged disputed input · pass")&&h.includes("~~~~\n"+policy+"\n~~~~"))
    const trace=actions.filter(a=>a.rule===c.name||a.rule===".lint-anything/drafts/"+c.name+"/policy.md")
      .map(a=>a.action==="dispute"?a.status:a.action)
    const seeded=batches.filter(b=>b.host===host&&b.kind==="seed"&&b.rule===c.name).length
    rules.push({name:c.name,seeded,trace,receipts:receipts.length,attempts:history.length,policy,suite,
      unchanged:await text(c.path)===c.source+"\n",examples:examples.length})
  }
  const usage=batches.filter(b=>b.host===host)
  observations.push({host,archive:new Bun.CryptoHasher("sha256").update(await Bun.file("candidate.tgz").arrayBuffer()).digest("hex"),
    prompt:events.some(e=>e.host===host&&e.kind==="prompt"&&e.event?.text?.trim()===prompt),
    task:(await text("note.txt")).trim()==="harbor\n3\nInstalling Orchard",
    selector:await text(".lint-anything/lib/select.ts")===selector,pending,
    stops:stops.map(e=>({blocked:e.blocked,incomplete:!!e.incomplete,findings:e.artifacts,credit:e.corrections})),
    requests:usage.reduce((s,b)=>s+(b.requests??0),0),tokens:usage.reduce((s,b)=>s+(b.tokens??0),0),
    errors:usage.filter(b=>b.kind==="error").length,rules})
}
const data=JSON.stringify(observations)
if(/\/Users\/|\/private\/|AIza[\w-]{35}|BEGIN PRIVATE KEY/.test(data))throw Error("Review locally")
save(process.env.TRIAL_OUTPUT || join(import.meta.dir,"desktop.json"),observations)
