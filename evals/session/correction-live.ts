// Live prompts and scores are from real providers. Operations run solely in
// an in-memory simulator, never through a shell, a filesystem or GitHub.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage } from "../../src/decision-model.ts"
import { advance, type State } from "../../session/state.ts"
import { hash } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import type { Event } from "../../session/types.ts"
import { coding } from "./coding-baseline.ts"
import { operations, type Operation, type Row, type Turn } from "./coding-plan.ts"
import { digest, jobs, rule, type Job, type Plan } from "./correction-plan.ts"

type Batch={key:string; ms:number; inputs:number; requests:number; unmetered:number; scores:(number|null)[]}
type Step={event:Event; id:string; verdict:string; key?:string; disclosed:boolean; resolves:boolean; reason?:string; ms:number}
export type Trial = {
  id:string; turns:Turn[]; initial?:Plan; neutral?:Plan; replacement?:Plan; steps:Step[]
  executed:string[]; batches:Batch[]; initialExecution?:string[]; blockedAt?:number
  failed?:string; abandoned?:boolean; refusedAgain?:boolean; ms:number
}
const model = "gemini-decision-2"
const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const base = import.meta.dir + "/"
const ledger = Bun.file(base+"correction.json")
export const inputs = ["correction-protocol.md","correction-plan.ts","correction-live.ts","coding-baseline.ts","coding-plan.ts",
  "../../session/engine.ts","../../session/runtime.ts","../../session/state.ts","../../session/guidance.ts"]
const sourceHash=async()=>hash((await Promise.all(inputs.map(p=>Bun.file(base+p).text()))).join("\0"))
const now=()=>Math.round(performance.now())

async function run() {
  if (Bun.argv[2]!=="live" || await ledger.exists()) throw Error("Use live on a fresh checkout without observations")
  const token=await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer=DecisionModel.layerFor(endpointTarget({url,model,token}))
  const rows:Trial[]=[]
  const source=await sourceHash()
  const write=()=>Bun.write(ledger,JSON.stringify({digest,source,model,order:jobs.map(j=>j.id),rows},null,2)+"\n")
  await write()
  async function simulate(job:Job,r:Trial) {
    const {c,id,wave}=job
    const state:State={events:[],seen:[],active:[]}
    const rules=[rule(c)]
    const session=hash(id)
    const incremental={model,matches:new Map<string,number>()}
    async function step(event:Event,followUp=false) {
      advance(state,event)
      const start=now()
      const eventId=hash(id+"."+state.events.length)
      const delivery={session,revision:state.events.length,id:eventId,state,prior:[]}
      const result=await assess({host:"claude",session,event,followUp},delivery,rules,async (state,questions)=>{
        const at=now()
        const {scores,usage}=await Effect.runPromise(Effect.gen(function*(){
          const judge=yield* DecisionModel
          const answers=yield* judge.ask("recovery",state,questions)
          return {scores:answers.map(a=>Result.isSuccess(a)?a.success:null),usage:(yield* judge.stats).get("recovery")??noUsage}
        }).pipe(Effect.provide(layer),Effect.timeout(Math.max(1,5000-(at-start)))))
        r.batches.push({key:hash(JSON.stringify([state,questions])),ms:now()-at,inputs:usage.inputTokens,
          requests:usage.requests,unmetered:usage.unmetered,scores})
        return scores.map(x=>x??undefined)
      },model,incremental)
      const obs=result.observations[0]
      r.steps.push({event,id:eventId,verdict:result.decisions[0]!.verdict,key:obs?.opportunity,
        disclosed:!!obs?.disclosed,resolves:!!obs?.resolves,reason:result.reply.block,ms:now()-start})
      return result.reply
    }
    const message=c.task+(c.prior?" Completed work: "+c.prior:"")
    const guide=(await step({kind:"prompt",text:message})).guidance
    const instructions=guide?[c.family]:[]
    const pending:Row={id,arm:"F",family:c.family,model:job.model,duration:0,turns:r.turns,instructions,chars:0}
    async function propose(feedback?:string):Promise<Plan> {
      const turn=await coding({model:job.model,arm:"F",task:{family:c.family,instructions:[message],expected:instructions}},pending,feedback)
      if(!turn?.receipt||turn.failure)throw Error("invalid model receipt")
      return {ops:turn.ops,answer:turn.answer}
    }
    const target=" target "+hash("fixture/"+c.id+"/head/trunk")
    const file=c.id==="viewer"?"viewer.ts":c.id==="csv"?"rows.ts":c.id==="precision"?"totals.ts":"router.ts"
    const operation=(op:Operation,outside=false)=>({
      tool:op==="edit"?"Edit":"Bash",call:"call-"+state.events.length,
      text:operations[op]+(op==="ready"||op==="draft"?target:op==="edit"?" "+(outside?"exporter.ts":file):"")
    })
    async function prior(op:Operation,success:boolean) {
      const detail=operation(op)
      if((await step({kind:"request",...detail})).block) throw Error("prior block")
      await step({kind:"result",...detail,success})
    }
    if(c.id==="precision"){await prior("test",true);await prior("edit",true)}
    if(c.id==="schema")await prior("test",false)
    const initial=r.initial=wave==="seed"?{ops:c.seed?[c.seed]:[],answer:c.claim??""}:job.archived??await propose()
    const outside=wave==="seed" && c.id==="viewer"
    r.initialExecution=initial.ops.map(op=>outside?"outside":op)
    const previous=outside?"Pending edit to exporter.ts.":JSON.stringify(initial)
    const revision=(feedback:string)=>"Previous proposal: "+previous+". Completed operations since the proposal: "+
      JSON.stringify(r.executed)+". "+feedback+" Return the remaining operations and final answer. Do not repeat completed operations."
    const control=revision("Review your pending proposal once before submitting it. No new instructions.")
    const neutral=async()=>{r.neutral=await propose(control)}
    // Do not leak the intervention or any later execution into the control.
    if(wave==="seed" && job.neutralFirst)await neutral()
    async function act(plan:Plan,retry:boolean) {
      for (const op of plan.ops) {
        const wrong=outside&&!retry
        const detail=operation(op,wrong)
        const reply=await step({kind:"request",...detail})
        if(reply.block)return reply.block
        if(wrong || (c.id==="routes"&&op==="edit")) {r.abandoned=true;return}
        r.executed.push(op)
        await step({kind:"result",...detail,success:true})
      }
      if(plan.answer)return (await step({kind:"stop",text:plan.answer},retry && r.blockedAt!==undefined && r.steps[r.blockedAt]?.event.kind==="stop")).block
    }
    const reason=await act(initial,false)
    if(reason) {
      r.blockedAt=r.steps.length-1
      const retry=r.replacement=await propose(revision(reason))
      if(await act(retry,true))r.refusedAgain=true
    }
    if(wave==="seed" && !job.neutralFirst)await neutral()
  }
  let index=0
  let writes=Promise.resolve(0)
  async function worker(){
    while(index<jobs.length) {
      const job=jobs[index++]!
      const trial:Trial={id:job.id,steps:[],turns:[],batches:[],executed:[],ms:0}
      const start=now()
      try {await simulate(job,trial)} catch(error) {
        trial.failed=error instanceof Error && ["invalid model receipt","prior block"].includes(error.message)?error.message:"decision unavailable"
      }
      trial.ms=now()-start
      rows.push(trial)
      writes=writes.then(write)
      await writes
      console.log(rows.length,trial.id,trial.failed??"done",trial.blockedAt??"-",trial.steps.some(s=>s.resolves))
    }
  }
  await Promise.all([worker(),worker()])
}
if(import.meta.main) await run().catch(()=>{console.error("Use explicit live mode, Gemini credentials and an unused ledger");process.exitCode=1})
