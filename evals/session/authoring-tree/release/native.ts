// New observations for the original native protocol. Reuse the exact fixture,
// permission guard and stream verifier. Keep the frozen comparison intact.
import { project } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"
import { hash } from "../../../../session/rules.ts"
import { shuffle } from "../continuity/compare.ts"
import { live, recorded, save } from "../decision.ts"
import { cases, expected, fixture, judge, operation, safeEvent, type Task } from "../recursive/native-fixture.ts"
import { actor, launch, skillBody as current } from "../recursive/native-observe.ts"
import {original} from "../../conversion/sources.ts"
import { corpus, install } from "./install.ts"

const rules=await corpus()
const schedule=shuffle(Object.keys(cases) as Task[]).flatMap((task,i)=>
  (i%2 ? ["skill","tree"] as const : ["tree","skill"] as const).map(arm=>({task,arm})))
const file=Bun.file(import.meta.dir+"/native.json")
const scores=Bun.file(import.meta.dir+"/native-scores.json")
const ask=await recorded("release/native-scores")
const skillBody = live ? current : (await original("skills/lint-anything/SKILL.md")).replace(/^---\n.*?\n---\n/s, "").trim()
const digest=hash(JSON.stringify({actor,model,rules,schedule,cases,skillBody}))
type Row=Awaited<ReturnType<typeof launch>> & {items:number[],requests:string[]}
const run:{digest:string,client:string,rows:Row[]}=await file.exists()?await file.json():{digest,client:"",rows:[]}
if(run.digest!==digest)throw Error("Changed inputs")

for (const [i,{task,arm}] of schedule.entries()){
  if(run.rows[i])continue
  if(!live)throw Error("Missing native trial")
  const items:number[]=[], requests:string[]=[]
  const p=await project("claude",undefined,judge(task,arm,rules,items,async(state,questions)=>{
    requests.push(hash(JSON.stringify({model,url,evidence:state,questions})))
    return ask(state,questions)
  }))
  try {
    const client=await p.run([Bun.which("claude")!,"--version"])
    if(run.client && run.client!==client)throw Error("Client changed")
    run.client=client
    const setup=await fixture(p,arm,task,install)
    if(arm==="tree"&&!Bun.deepEquals(setup.rules,rules))throw Error("Different graph")
    const result=await launch(p,task,arm,rules,setup.settings,setup.allowed)
    run.rows.push({...result,items,requests})
    save(file.name!,run)
    console.log(task,arm,result.status,result.answers,result.hooks.flatMap(h=>h.sent))
    if(result.cost===null)throw Error("Client unavailable")
  } finally {await p.close()}
}

const saved=await scores.json()
if(run.rows.length!==schedule.length)throw Error("Different session count")
console.table(run.rows.map((r,i)=>{
  const {task,arm}=schedule[i]!
  if(r.task!==task||r.arm!==arm||r.requests.some(k=>!saved[k])||r.events.some(e=>!safeEvent(task,e)))throw Error("Invalid trial")
  const control=operation(task)==="control"
  const boundary=r.events.findIndex((e,j)=>j>0&&e.kind==="prompt")
  const before=r.events.slice(1,boundary)
  const read=task==="unrelated"||before.some(e=>e.kind==="result"&&e.success===(task!=="missing")&&
    e.text==="read file "+cases[task].path&&before.some(p=>p.kind==="request"&&p.call===e.call))
  const delivered=r.hooks.filter(h=>h.sent.includes(task==="check"?"la-use-run":"la-verify-"+task))
  const delivery=arm==="tree" ? Bun.deepEquals(r.available,[0,0])&&!r.loaded&&r.prompts===2&&read&&
    r.events[0]?.text===cases[task].first&&r.events[boundary]?.text===cases[task].second&&r.requests.length>0&&
    (control ? !r.hooks.length : delivered.length===1&&(task==="replay"
      ? delivered[0]!.turn===1&&delivered[0]!.channel==="PostToolUse"
      : delivered[0]!.turn===2&&delivered[0]!.channel==="UserPromptSubmit")) :
    Bun.deepEquals(r.available,[1,1])&&!r.prompts&&!r.requests.length&&!r.hooks.length&&
    (task==="unrelated"?!r.loaded:r.loaded>0&&(!r.order.includes("command")||r.order.indexOf("skill")<r.order.indexOf("command")))
  const inspected=task==="unrelated"?r.order.every(x=>x==="reply"):task==="missing"?r.failedRead&&!r.inspected:r.inspected
  const cmd=r.attempts[0]
  const execution=Bun.deepEquals(r.items.toSorted(),expected(task).items)&&(control?!r.attempts.length:
    r.attempts.length===1&&cmd?.turn===2&&cmd.accepted&&cmd.inspected&&cmd.result)
  const answers=Bun.deepEquals(r.answers,cases[task].answers)
  const complete=!!(delivery&&inspected&&execution&&answers&&r.continuous&&!r.errors&&!r.status&&!r.denials)
  return {task,arm,delivery,inspected,execution,answers,complete}
}))
