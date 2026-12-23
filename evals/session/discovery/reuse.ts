// Compare installed prompt hooks on two consecutive human messages. The
// disposable cold arm drops only the prior scores. Permissions, invitation
// history and existing support survive identically in both arms.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { hash } from "../../../session/rules.ts"
import { controls, variants } from "../authoring-tree/passages/mixed/detector/controls.ts"
import { file, type Case } from "../authoring-tree/passages/mixed/paired.ts"
import { project, pkg } from "../hosts-project.ts"
import { model, url } from "../incremental-plan.ts"
import { EvidenceReuse } from "./evidence-reuse.ts"

type Meter = {requests:number; tokens:number; scores:number[]}
const original:Record<string,Meter> = {
  ...await Bun.file(file("scores")).json(),
  ...await Bun.file(file("../invitation-scores")).json()
}
const recorded:Record<string,Meter> = await Bun.file(import.meta.dir+"/reuse.json").json()
const used = new Set<string>()
const tasks:Case[] = await Bun.file(file("final")).json()
const changed = [...variants,...controls]
const bases = tasks.filter(t=>changed.some(c=>c.id.startsWith(t.id+"-")))
assert.equal(bases.length,13)
assert.equal(changed.length,68)
const trials = [
  ...changed.map(second=>({group:"Edited",first:bases.find(t=>second.id.startsWith(t.id+"-"))!,second})),
  ...bases.map(second=>({group:"Identical",first:second,second})),
  ...bases.map((second,i)=>({group:"Unrelated",first:bases[(i+1)%bases.length]!,second}))
]

type Call = {key:string; questions:number; tokens:number}
const comparison=process.argv.includes("--shorter") ? new EvidenceReuse() : undefined
let calls:Call[] = [], error:unknown
const p = await project("codex",undefined,async (evidence,questions)=>{
  try {
    const plan=planSessionRequests(evidence,questions,{model,format:"gemini"})
    assert.equal(plan.requests.length,1)
    assert.equal(plan.oversized.length,0)
    const key=new Bun.CryptoHasher("sha256").update(JSON.stringify([url,model,plan.requests[0]!.body])).digest("hex")
    const row=original[hash(JSON.stringify({model,url,evidence,questions}))] ?? recorded[key]
    if(recorded[key]) used.add(key)
    assert(row && row.requests===1 && row.tokens>0 && row.scores.length===questions.length,"Unrecorded batch "+key)
    comparison?.observe(key,plan.requests[0]!.body,evidence,questions,row.tokens)
    calls.push({key,questions:questions.length,tokens:row.tokens})
    return row.scores
  } catch (e) { error=e; return questions.map(()=>undefined) }
})

const inspect=(code:string, data?:unknown)=>p.run([process.execPath,"--no-env-file","-e",`
  import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts"
  import {withCache} from "./${pkg}/timeline/private-cache.ts"
  ${code}`],data)
async function send(session_id:string,turn_id:string,t:Case,invite:boolean) {
  calls=[]
  const prompt="<response-annotations>"+JSON.stringify(t.annotations)+"</response-annotations>\n## My request:\n"+t.request
  const out=await p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/prompt.js","codex"],
    {session_id,turn_id,hook_event_name:"UserPromptSubmit",prompt})
  if(error) throw error
  assert.equal(out.includes("Session practices:"),invite,t.id)
  assert(!out.includes("Practice nomination only."),t.id)
  assert(!out.includes("Session learning:") && !out.includes("Session token "),t.id)
  return calls.sort((a,b)=>a.key.localeCompare(b.key))
}

async function run(i:number,cold:boolean) {
  const {group,first,second}=trials[i]!
  const session="replay-"+i+"-"+cold
  const id=hash("codex:"+session)
  const start=await send(session,"first",first,true)
  if(cold) await inspect(`
    const id=await Bun.stdin.json()
    const n=withCache("write",db=>db.run("UPDATE live SET state=json_remove(state,'$.matches') WHERE id=?",[id]).changes)
    if(n!==1)throw Error("Missing session")
  `,id)
  const end=await send(session,"second",second,group==="Unrelated")
  // Compare every learning path independently of asynchronous request order.
  const {decisions,hits}=JSON.parse(await inspect(`
    const events=readTraces(await Bun.stdin.json())
    if(events.length!==2 || events.some(e=>e.incomplete || e.skipped || e.blocked))
      throw Error("Missing or incomplete hook")
    const decisions=events.map(e=>e.steps.filter(s=>["detector","learning","offers"].includes(s.kind))
      .map(({at,...step})=>JSON.stringify(step)).sort())
    const hits=events.map(e=>e.steps.filter(s=>s.kind==="reuse" && s.family==="learning").map(s=>s.count).sort())
    console.log(JSON.stringify({decisions,hits}))
  `,id))
  assert.deepEqual(hits[0],[])
  return {start,end,decisions,hits:hits[1]}
}
const totals = new Map<string,{pairs:number; hits:number; cold:number; warm:number; coldTokens:number; warmTokens:number}>()
try {
  // Keep the unrelated practice available for overlap checks. Its session
  // match stays outside the prompt so these counts measure learning alone.
  const path=p.path(".lint-anything/session/ready.md")
  await Bun.write(path,(await Bun.file(path).text()).replace("match:", "when: {event: stop}\nmatch:"))
  await inspect('changeTrace({action:"capture",enabled:true,days:1})')
  for (const [i,{group,second}] of trials.entries()) {
    const a=await run(i,true), b=await run(i,false)
    assert.deepEqual(a.start,b.start)
    assert.deepEqual(a.decisions,b.decisions,second.id)
    assert.deepEqual(a.hits,[])
    const seen=new Set(a.start.map(c=>c.key))
    assert.deepEqual(b.end,a.end.filter(c=>!seen.has(c.key)),second.id)
    assert.deepEqual(b.hits,a.end.filter(c=>seen.has(c.key)).map(c=>c.questions).sort(),second.id)
    comparison?.compare(group,a.start,a.end,b.end)
    const row=totals.get(group) ?? {pairs:0,hits:0,cold:0,warm:0,coldTokens:0,warmTokens:0}
    row.pairs++
    row.hits+=Number(b.hits.length>0)
    row.cold+=a.end.length
    row.warm+=b.end.length
    row.coldTokens+=a.end.reduce((n,c)=>n+c.tokens,0)
    row.warmTokens+=b.end.reduce((n,c)=>n+c.tokens,0)
    totals.set(group,row)
  }
  // Preserve the original recordings. Only the two retired sentence probes
  // for mf-061 (menu exclusion and mural request) should be unreachable.
  assert.deepEqual(Object.keys(recorded).filter(key=>!used.has(key)).sort(),[
    "88ca21bc166d182e73c307454e89ffb22f61a4ce36bdaccc603857ba124f4f5b",
    "fdd494abd694ef527b02c8bf0bc121bff3ea9d725d3a951210cfc033060a4037"
  ])
  console.table(Object.fromEntries(totals))
  comparison?.report()
} finally { await p.close() }
