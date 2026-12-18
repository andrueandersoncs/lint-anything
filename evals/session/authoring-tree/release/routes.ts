// Separate known development regressions from fresh, independently labeled cases.
// No labels or task IDs enter the questions. Count complete instruction bodies
// in the host response, including unwanted disclosures.
import { assess, header } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash } from "../../../../session/rules.ts"
import { model } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { tasks, controls } from "../full/holdout.ts"
import { tasks as supplement } from "../full/supplement/tasks.ts"
import { corpus as previous } from "../recursive/install.ts"
import { corpus } from "./install.ts"

const path=(name:string)=>import.meta.dir+"/"+name+".json"
type Label={required:string[],optional:string[]}
type Case=Label & {id:string,prompt:string}
const expected:Record<string,Label>=await Bun.file(path("../full/expected")).json()
const development:Case[]=[
  ...tasks.map(({id,prompt})=>({id,prompt,...expected[id]!})),
  ...controls.map((prompt,i)=>({id:"quiet-"+i,prompt,required:[],optional:[]})),
  ...supplement.map(({id,prompt,required})=>({id,prompt,required:[required],optional:[]}))
]
const trial=Bun.argv[3] === "holdout"
const cases:Case[]=trial ? await Bun.file(path("holdout")).json() : development
if(new Set(cases.map(t=>t.id)).size!==cases.length) throw Error("Duplicate task")
const group=trial?"holdout":"development"
const ask=await recorded("release/"+group+"-scores")
for(const [name,get] of [["candidate",corpus],["previous",previous]] as const) {
  if(!trial && name==="previous") continue
  const rules=await get()
  for(const c of cases) for(const id of [...c.required,...c.optional])
    if(!rules.some(r=>r.id===id && r.body)) throw Error("Unknown instruction "+id)
  const router=withCompatibility(ask,model,new Map())
  const approval=await reviewCompatibility(rules,router)
  async function turn({id,prompt,required,optional}:Case){
    const event={kind:"prompt" as const,text:prompt}
    const hook={host:"claude" as const,session:id,event}
    const state={events:[event],active:[],seen:[]}
    const {observations,decisions,reply}=await assess(hook,{session:id,id,state,prior:[],revision:1},
      rules,router,model,{model,matches:new Map()})
    const response=respond(hook,reply) as {hookSpecificOutput?:{additionalContext?:string}}|undefined
    const sent=observations.filter(o=>o.disclosed).map(o=>o.rule)
    const bodies=rules.filter(r=>sent.includes(r.id)).map(r=>r.body)
    if((response?.hookSpecificOutput?.additionalContext??"")!==(sent.length?header+bodies.join("\n"):""))
      throw Error("Unexpected delivery "+id)
    const matched=decisions.filter(d=>d.applicable&&rules.some(r=>r.id===d.id&&r.body)).map(d=>d.id)
    return {id,sent,matched,missing:required.filter(r=>!sent.includes(r)),
      extras:sent.filter(r=>![...required,...optional].includes(r))}
  }
  const rows=[]
  for(let i=0;i<cases.length;i+=3)
    rows.push(...await Promise.all(cases.slice(i,i+3).map(turn)))
  const file=path(group+"-"+name)
  const evidence={digest:hash(JSON.stringify({model,cases,rules})),approval,rows}
  if(live) save(file,evidence)
  else if(!Bun.deepEquals(evidence,await Bun.file(file).json())) throw Error("Delivery changed")
  const included=trial ? rows : rows.slice(0,tasks.length+controls.length)
  const relevant=included.filter((_,i)=>cases[i]!.required.length)
  const total=cases.slice(0,included.length).flatMap(c=>c.required).length
  console.log(group,name,{approval,required:total,received:total-relevant.flatMap(r=>r.missing).length,
    complete:relevant.filter(r=>!r.missing.length).length,tasks:relevant.length,
    extras:relevant.flatMap(r=>r.extras).length,controls:included.length-relevant.length,
    noisy:included.filter((r,i)=>!cases[i]!.required.length&&r.sent.length).length})
  for(const row of included) if(row.missing.length||row.extras.length)
    console.log(row.id,"missed",row.missing.join(","),"extra",row.extras.join(","))
  if(!trial) console.log("Supplement misses",rows.slice(included.length).filter(r=>r.missing.length).map(r=>r.id))
}
