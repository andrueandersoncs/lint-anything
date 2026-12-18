import { assess, header } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import { model } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { tasks, controls } from "../full/holdout.ts"
import { tasks as supplement } from "../full/supplement/tasks.ts"
import { corpus } from "./install.ts"

const file = (name:string)=>import.meta.dir+"/"+name+".json"
const rules = await corpus()
const ask = withCompatibility(await recorded("recursive/route-scores"),model,new Map())
const approved = await reviewCompatibility(rules,ask)
type Route = {sent:string[],matched:string[]}
const result:Record<string,Route> = {}
const cases = [...tasks,...controls.map((prompt,i)=>({id:"control-"+(i+1),prompt})),...supplement]
let cursor=0
async function worker(){
  while(cursor<cases.length){
    const {id,prompt} = cases[cursor++]!
    const event={kind:"prompt" as const,text:prompt}
    const hook={host:"claude" as const,session:id,event}
    const state={events:[event],active:[],seen:[]}
    const {observations,decisions,reply}=await assess(hook,{session:id,id,state,prior:[],revision:1},
      rules,ask,model,{model,matches:new Map()})
    const response=respond(hook,reply) as {hookSpecificOutput?:{additionalContext?:string}}|undefined
    const sent=observations.filter(o=>o.disclosed).map(o=>o.rule)
    const bodies=rules.filter(r=>sent.includes(r.id)).map(r=>r.body)
    if ((response?.hookSpecificOutput?.additionalContext??"")!==(sent.length?header+bodies.join("\n"):""))
      throw Error("Unexpected delivery "+id)
    result[id]={sent,matched:decisions.filter(d=>d.applicable&&rules.some(r=>r.id===d.id&&r.body)).map(d=>d.id)}
  }
}
await Promise.all(Array.from({length:3},worker))
const ordered = Object.fromEntries(cases.map(({id})=>[id,result[id]]))
if (live) save(file("routes"),ordered)
else if(!Bun.deepEquals(ordered,await Bun.file(file("routes")).json())) throw Error("Different routes")
const expected:Record<string,{required:string[],optional:string[]}>=await Bun.file(file("../full/expected")).json()
function budget(routes: Record<string, Route>, limit: number) {
  let covered=0, required=0, extras=0, unwanted=0, characters=0
  for (const {id} of cases.slice(0,tasks.length+controls.length)) {
    const current=routes[id]!
    let remaining=limit
    const selected=rules.filter(r=>{
      if(!current.matched.includes(r.id)||r.body.length>remaining) return false
      remaining-=r.body.length
      return true
    })
    const sent=selected.map(r=>r.id)
    if(limit===4000&&!Bun.deepEquals(sent,current.sent))throw Error("Order mismatch "+id)
    const label=expected[id]
    if(!label){unwanted+=Number(!!sent.length);continue}
    characters+=selected.reduce((s,r)=>s+r.body.length,0)
    covered+=Number(label.required.every(k=>sent.includes(k)))
    required+=label.required.filter(k=>sent.includes(k)).length
    extras+=sent.filter(k=>!label.required.includes(k)&&!label.optional.includes(k)).length
  }
  return {limit,covered,required,extras,unwanted,characters}
}
console.log("Whole graph compatibility",approved)
for (const cohort of [await Bun.file(file("../full/deliveries")).json(),result])
  console.table([2000,4000,6000,8000,Infinity].map(n=>budget(cohort,n)))
console.log("Supplement",supplement.filter(t=>result[t.id]!.sent.includes(t.required)).length,"of",supplement.length)
