// Compare first-turn guidance in the real engine. No classification labels,
// task IDs, rubrics or expected output go to the decision model.
import { assess, header } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash } from "../../../../session/rules.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { controls, tasks } from "../full/holdout.ts"
import { tasks as supplement } from "../full/supplement/tasks.ts"
import { corpus as baseline } from "../release/install.ts"
import previous from "../release/holdout.json"
import { corpus, role } from "./install.ts"

const path = (name:string) => import.meta.dir+"/"+name+".json"
type Labels={required:string[],optional:string[]}
type Case=Labels & {id:string,prompt:string}
const known:Record<string,Labels>=await Bun.file(path("../full/expected")).json()
const fresh=Bun.argv[3]==="unseen"
const cases:Case[]=fresh ? await Bun.file(path("unseen")).json() : [
  ...tasks.map(({id,prompt})=>({id,prompt,...known[id]!})),
  ...controls.map((prompt,i)=>({id:"quiet-"+i,prompt,required:[],optional:[]})),
  ...previous,...supplement.map(t=>({...t,required:[t.required],optional:[]}))
]
if(new Set(cases.map(c=>c.id)).size!==cases.length) throw Error("Duplicate task")
const group=fresh?"unseen":"development"
const ask=await recorded("progressive/"+group+"-scores")
for (const [name,get] of [["candidate",corpus],["baseline",baseline]] as const) {
  if(!fresh&&name==="baseline") continue
  const rules=await get()
  for(const {required,optional} of cases) for(const id of [...required,...optional])
    if(!rules.some(r=>r.id===id&&r.body)) throw Error("Unknown instruction "+id)
  const memory=new Map<string,number[]>()
  const approval=await reviewCompatibility(rules,withCompatibility(ask,model,memory))
  async function promptCase({id,prompt,required,optional}:Case){
    const event={kind:"prompt" as const,text:prompt}
    const hook={host:"claude" as const,session:id,event}
    const state={events:[event],active:[],seen:[]}
    const calls:string[]=[]
    const request=withCompatibility((evidence,questions)=>{
      calls.push(hash(JSON.stringify({model,url,evidence,questions})))
      return ask(evidence,questions)
    },model,new Map(memory))
    const {observations,decisions,reply}=await assess(hook,{session:id,id,state,prior:[],revision:1},
      rules,request,model,{model,matches:new Map()})
    const response=respond(hook,reply) as {hookSpecificOutput?:{additionalContext?:string}}|undefined
    const sent=observations.filter(o=>o.disclosed).map(o=>o.rule)
    const context=response?.hookSpecificOutput?.additionalContext??""
    if(context!==(sent.length?header+rules.filter(r=>sent.includes(r.id)).map(r=>r.body).join("\n"):""))
      throw Error("Unexpected guidance "+id)
    const matched=decisions.filter(d=>d.applicable&&rules.some(r=>r.id===d.id&&r.body)).map(d=>d.id)
    const picked=[...new Set(sent.map(role))]
    return {id,sent,matched,missing:required.filter(r=>!picked.includes(r)),characters:context.length,
      extras:sent.filter(r=>![...required,...optional].includes(role(r))),calls:calls.sort()}
  }
  const rows=[]
  for(let i=0;i<cases.length;i+=4) rows.push(...await Promise.all(cases.slice(i,i+4).map(promptCase)))
  const data={digest:hash(JSON.stringify({model,cases,rules})),approval,rows}
  const file=path(group+"-"+name)
  if(live)save(file,data)
  else if(!Bun.deepEquals(data,await Bun.file(file).json()))throw Error("Routing changed")
  console.log(group,name,{approval})
  for(const [start,end] of fresh?[[0,cases.length] as const]:[[0,44] as const,[44,60] as const,[60,cases.length] as const]){
    const sample=rows.slice(start,end)
    const total=cases.slice(start,end).flatMap(c=>c.required).length
    const positive=sample.filter((r,i)=>cases[start+i]!.required.length)
    console.log({required:total,received:total-positive.flatMap(r=>r.missing).length,
      complete:positive.filter(r=>!r.missing.length).length,positive:positive.length,
      extras:start===60?undefined:positive.flatMap(r=>r.extras).length,controls:sample.length-positive.length,
      noisy:sample.filter((r,i)=>!cases[start+i]!.required.length&&r.sent.length).length})
    for(const row of sample)if(row.missing.length||start!==60&&row.extras.length)
      console.log(row.id,"miss",row.missing.join(","),"extra",row.extras.join(","))
  }
}
