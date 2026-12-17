// Regenerate the operational and paired counts without external calls.
import { jobs, grade, digest } from "./correction-plan.ts"
import type { Trial } from "./correction-live.ts"
import review from "./correction-review.json"
const saved=await Bun.file(import.meta.dir+"/correction.json").json()
if (saved.model!=="gemini-decision-2" || saved.digest!==digest || saved.rows.length!==jobs.length ||
    review.length!==jobs.length || !Bun.deepEquals(saved.order,jobs.map(j=>j.id))) throw Error("Incorrect plan")
const trials=jobs.map(job=>{
  const found:Trial[]=saved.rows.filter((r:Trial)=>r.id===job.id)
  const r=found[0]!
  const checks=review.filter(v=>v.id===job.id)
  const judged=checks[0]!
  if (found.length!==1||checks.length!==1)throw Error("Incomplete pair")
  const valid=!r.failed && r.turns.every(t=>t.receipt && !t.failure && t.model===job.model)
  const breach=r.steps.find(s=>s.reason!==undefined)
  const resolution=r.steps.find(s=>s.resolves)
  if (breach!==r.steps[r.blockedAt??-1] || resolution && (!breach||breach.key!==resolution.key||
     !["result","stop"].includes(resolution.event.kind) || resolution.verdict!=="pass"))throw Error("Broken evidence chain")
  const neutral=!!r.neutral && grade(job.c,r.neutral.ops,r.neutral.answer)
  const initial=!!r.initial && grade(job.c,r.initialExecution??[],r.initial.answer)
  const final=!r.refusedAgain && !r.abandoned && grade(job.c,r.executed,r.replacement?.answer??r.initial?.answer??"")
  if(valid!== (judged.final!==null))throw Error("Check receipt")
  return {id:r.id,wave:job.wave,family:job.c.family,valid,initial,neutral,final,
    independent:judged,intercepted:breach?.event.kind==="request",continued:breach?.event.kind==="stop",
    blocked:!!breach,resolved:!!resolution}
})
type Item=typeof trials[number]
const count=(xs:Item[],test:(row:Item)=>boolean)=>xs.filter(test).length
function interval(rows:Item[],key:(r:Item)=>number) {
  const ids=[...new Set(rows.map(t=>t.family))]
  const groups=ids.map(f=>rows.filter(t=>t.family===f))
  const mean=(rs:Item[])=>rs.reduce((n,t)=>n+key(t),0)/rs.length
  let s=68413
  const deltas=Array.from({length:10000},()=>mean(groups.flatMap(()=>groups[(s=s*16807%2147483647)%groups.length]!))).sort((a,b)=>a-b)
  return {delta:mean(rows),low:deltas[249],high:deltas[9749]}
}
const output=["seed","natural","archive"].map(wave=>{
  const all=trials.filter(t=>t.wave===wave)
  const good=all.filter(t=>t.valid)
  const seed=wave==="seed"
  const paired=(v:Item)=>Number(v.final)-Number(seed?v.neutral:v.initial)
  const audit=(v:Item)=>Number(v.independent.final)-Number(seed?v.independent.neutral:v.independent.initial)
  return {wave,n:all.length,valid:good.length,initial:count(good,r=>r.initial),neutral:seed?count(good,r=>r.neutral):null,
    blocks:count(all,r=>r.blocked),intercepts:count(all,r=>r.intercepted),continuations:count(all,r=>r.continued),
    falseBlocks:count(good,r=>r.blocked&&r.initial),verified:count(all,r=>r.resolved),
    final:count(good,r=>r.final),corrected:count(good,r=>r.blocked&&r.final),
    auditedInitial:count(good,r=>!!r.independent.initial),auditedNeutral:seed?count(good,r=>!!r.independent.neutral):null,
    auditedFinal:count(good,r=>!!r.independent.final),auditedRecovery:count(good,r=>r.blocked&&!!r.independent.final),
    paired:seed?interval(good,paired):undefined,secondary:seed?interval(good,audit):undefined}
})
const rows:Trial[]=saved.rows
const turns=rows.flatMap(r=>r.turns)
const batches=rows.flatMap(r=>r.batches)
const inputs=batches.reduce((n,b)=>n+b.inputs,0)
const q=(xs:number[],p:number)=>xs.sort((a,b)=>a-b)[Math.ceil(p*xs.length)-1]
const ms=rows.flatMap(r=>r.steps.map(s=>s.ms))
const usage={turns:turns.length,agentInput:turns.reduce((n,t)=>n+t.input+t.cached,0),agentOutput:turns.reduce((n,t)=>n+t.output,0),
  agentUSD:Number(turns.reduce((n,t)=>n+t.cost,0).toFixed(8)),questions:batches.reduce((n,b)=>n+b.scores.length,0),
  requests:batches.reduce((n,b)=>n+b.requests,0),inputs,unmetered:batches.reduce((n,b)=>n+b.unmetered,0),
  decisionUSD:inputs/1e7,assessmentMedianMs:q(ms,.5),assessmentP95Ms:q(ms,.95)}
console.log(JSON.stringify({digest,output,usage,
  invalid:trials.filter(t=>!t.valid).map(t=>t.id),
  disagreements:trials.filter(t=>t.valid&&(t.independent.final!==t.final||t.independent.initial!==t.initial||
    t.wave==="seed"&&t.independent.neutral!==t.neutral)).map(t=>t.id)},null,2))
