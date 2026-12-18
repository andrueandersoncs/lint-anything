// Post-study diagnosis. Preserve the first results and exercise ordinary
// Markdown conditions with exactly the same assessment and host adapters.
import { assess } from "../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import { hash, parseRule, serialize, validate } from "../../../../session/rules.ts"
import { advance, clean, type State } from "../../../../session/state.ts"
import type { Guard, Rule } from "../../../../session/types.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, role } from "./install.ts"
import { studies, type Study } from "./stages-plan.ts"
import { transfer } from "./stages-transfer.ts"
import { checks, prepare } from "./continuity-plan.ts"
import prompts from "./unseen.json"

function direct(match:string):Guard {
  const prompt:Guard={all:[{event:"prompt"},{match}]}
  return {any:[prompt,{after:prompt}]}
}
const projected=Bun.argv[3]==="projected"
export async function refined(){
  const rules=await corpus()
  const signals = new Map<string,Guard>()
  for(const r of rules) if(!r.match && !r.body && r.when && "any" in r.when && r.when.any.every(g=>"signal" in g))
    signals.set(r.id,r.when)
  const extra:Rule[]=[]
  for (const r of rules) {
    const now=signals.get(r.id)
    // Applicability at the reply depends on the prior prompt and result.
    // The reply itself remains available to the violation check.
    if(now) extra.push({...r,id:r.id+"-stop", evidence:projected?["prompt","result"]:undefined,
      when:{all:[{event:"stop"},{after:now}]}})
    if(r.parents) r.parents=r.parents.flatMap(p=>signals.has(p)?[p,p+"-stop"]:[p])
    if(r.id==="la-session-record"){
      const lead=signals.get("la-lead")!
      r.when={any:[lead,{all:[{event:"stop"},{after:lead}]},
        direct("The user is explicitly asking about recording support, submitting evidence, disputing a practice or retrying a submission in lint-anything.")]}
    }
    if(r.id==="la-history-discovery")
      r.when=direct("The human requests a history discovery run or asks for technical instructions about running it, exports, import limits or worktree selection. Exclude asking about permission alone.")
  }
  const parsed=[...rules,...extra].map(r=>parseRule(r.id,serialize(r))).sort((a,b)=>a.id+".md"<b.id+".md"?-1:1)
  validate(parsed)
  return parsed
}
const rules=await refined()
const ask=await recorded("progressive/refine-scores")
const old:Record<string,{scores:number[]}>=Object.assign({},...await Promise.all(
  ["unseen","stages","stages-transfer","continuity"].map(name=>Bun.file(import.meta.dir+"/"+name+"-scores.json").json())))
type Sample=Study & {target?:string,expected?:string}
async function run({id,steps,target,expected}:Sample){
  const router=withCompatibility(async(evidence,questions)=>{
    const k=hash(JSON.stringify({model,url,evidence,questions}))
    return old[k]?.scores??await ask(evidence,questions)
  },model,new Map())
  await reviewCompatibility(rules,router)
  const session=hash(id)
  const state:State={events:[],active:[],seen:[]}
  const incremental={model,matches:new Map<string,number>()}
  const rows=[]
  for(const [i,step] of steps.entries()){
    const event=clean(step.event)
    if(event.kind==="prompt")incremental.matches.clear()
    advance(state,event)
    const hook={session,event,host:"claude" as const}
    const {reply,observations,decisions}=await assess(hook,{session,id:hash(session+i),revision:i+1,state,prior:[]},rules,router,model,incremental)
    const sent=observations.filter(o=>o.disclosed).map(o=>o.rule)
    const host=respond(hook,reply) as {decision?:string,hookSpecificOutput?:{additionalContext?:string}}|undefined
    for(const name of sent)if(!host?.hookSpecificOutput?.additionalContext?.includes(rules.find(r=>r.id===name)!.body))throw Error("Host omitted guidance")
    const required=step.required??[],allowed=[...required,...step.optional??[]]
    const missing=required.filter(n=>!sent.map(role).includes(n))
    const extras=sent.filter(n=>!allowed.includes(role(n)))
    if(event.kind==="stop"){
      const decision=decisions.find(d=>d.id===target)!
      const blocks=observations.filter(o=>o.intervened).map(o=>o.rule)
      const ok=decision.verdict===expected && decision.applicable===(expected!=="inapplicable") &&
        Bun.deepEquals(blocks,expected==="violation"?[target]:[]) && (host?.decision==="block")===(expected==="violation")
      const timely=rows.every((r,i)=>r.sent.includes(prepare)===(!!steps[i]!.event.signals?.includes("practice-ready")&&id!=="waived"))
      return {id,rows,stop:{expected,actual:decision.verdict,ok,blocks,timely}}
    }
    rows.push({sent,missing,extras})
  }
  return {id,rows}
}
const result=[]
const groups:Sample[][]=[studies,transfer,checks,prompts.map(p=>({id:p.id,steps:[{event:{kind:"prompt",text:p.prompt},required:p.required,optional:p.optional}]}))]
for(const group of groups){
  const trials=[]
  for(let i=0;i<group.length;i+=4) trials.push(...await Promise.all(group.slice(i,i+4).map(run)))
  const rows=trials.flatMap(r=>r.rows)
  console.log(group.length,group===checks?{failed:trials.filter(t=>!t.stop?.ok).map(t=>t.id),timingMiss:trials.filter(t=>!t.stop?.timely).map(t=>t.id)}:
    {misses:rows.flatMap(r=>r.missing).length,extras:rows.flatMap(r=>r.extras).length,
      clean:trials.filter(t=>t.rows.every(r=>!r.missing.length&&!r.extras.length)).length})
  result.push({group:group===studies?"development":group===transfer?"transfer":group===checks?"stop":"prompts",trials})
}
const path=import.meta.dir+(projected?"/refine-projected.json":"/refine.json")
if(live)save(path,result)
else if(!Bun.deepEquals(result,await Bun.file(path).json()))throw Error("Refinement changed")
