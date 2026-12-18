import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import type { State } from "../../session/state.ts"
import { rules, traces as calibration } from "./scenarios.ts"
import { regressions } from "./prefix-regression-fixtures.ts"
import { historicalEngine, compatibleReplay } from "./prefix-archive.ts"

const cohort=Bun.argv[3]??"original"
if(!["original","repeat","fresh","final","final-fresh","scoped","scoped-fresh"].includes(cohort)) throw Error("Unknown cohort")
const archived=!cohort.startsWith("scoped")
const historical=archived?historicalEngine(cohort):undefined
const {incomplete}=await import("../../session/engine.ts")
const {assess}=await import("../../session/runtime.ts")
const {advance}=await import("../../session/state.ts")
const traces=cohort.endsWith("fresh")?regressions:calibration
export const ledger = import.meta.dir+"/prefix-"+(cohort==="original"?"":cohort+"-")+"observations.json"
const model="gemini-decision-2"
const url="https://generativelanguage.googleapis.com/v1beta/decisions"
// Archived IDs identify historical source captures. Ordered question digests
// and all recorded outcomes are verified against those engine versions.
const fingerprint=historical??hash((await Promise.all(["prefix-protocol.md","prefix-trial.ts","scenarios.ts",
  "prefix-final-protocol.md","prefix-scoped-protocol.md",
  "prefix-regression-protocol.md","prefix-regression-fixtures.ts",
  "../../session/engine.ts","../../session/state.ts","../../session/runtime.ts","../../session/hosts.ts","../../session/guidance.ts",
  "../../session/privacy.ts","../../src/decision-model.ts"].map(f=>Bun.file(import.meta.dir+"/"+f).text()))).join("\0"))
const elapsed=(start:number)=>Math.round((performance.now()-start)*100)/100
type Batch={ digest:string; probabilities:(number|null)[] }
type Row={
  index:number; prefix:number; kind:string; text?:string; session:string; family:string; note:string
  label:string; target:string; matches:string[]; uncertain:string[]; disclosed:string[]
  violations:string[]; blocks:string[]; resolves:string[]; missing:boolean; opportunities:string[]
  error?:string; ms:number; requests:number; tokens:number; unmetered:number; batches:Batch[]
}
export type Run={ model:string; fingerprint:string; started:string; bun:string; rows:Row[] }
type Evaluation=ReturnType<typeof assess>
async function connection() {
  const token=await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  return DecisionModel.layerFor(endpointTarget({url,model,token}))
}
async function trial(live:boolean) {
  if(live&&archived) throw Error("The initial runs are archived. Choose scoped or scoped-fresh.")
  if(live&&await Bun.file(ledger).exists()) throw Error("Preserve calibration data")
  const loaded:Run|undefined=live?undefined:await Bun.file(ledger).json()
  if(loaded&&!compatibleReplay(loaded.fingerprint,fingerprint)) throw Error("Unrecognized engine replay source " + fingerprint)
  const layer=live?await connection():undefined
  const run:Run={model,fingerprint,started:new Date().toISOString(),bun:Bun.version,rows:[]}
  for(const [index,trace] of traces.entries()) {
    const session=hash("calibration:"+index)
    const state:State={events:[],seen:[],active:[]}
    if(trace.events.length!==trace.expected.length) throw Error("Missing label")
    for(const [i,original] of trace.events.entries()) {
      const event=structuredClone(original)
      advance(state,event)
      const delivery={id:hash(session+":"+i),session,state,revision:i+1,prior:[]}
      const row:Row={
        index,prefix:i+1,kind:event.kind,text:event.text,session,family:trace.family,note:trace.note,
        label:trace.expected[i]!,target:"×",matches:[],uncertain:[],disclosed:[],violations:[],
        blocks:[],resolves:[],opportunities:[],missing:incomplete(state.events),
        ms:0,requests:0,tokens:0,unmetered:0,batches:[]
      }
      const score=(ask:Ask)=>assess({event,host:"codex",session},delivery,rules,ask,hash(url+" "+model))
      let result:Awaited<Evaluation>|undefined
      const saved=loaded?.rows[run.rows.length]
      if(layer) {
        const start=performance.now()
        try {
          result=await Effect.runPromise(Effect.gen(function*(){
            const adapter=yield* DecisionModel
            return yield* Effect.tryPromise({
              try:signal=>score(async(state,questions)=>{
                signal.throwIfAborted()
                const answers=await Effect.runPromise(adapter.ask("prefix",state,questions),{signal})
                const probabilities=answers.map(a=>Result.isSuccess(a)?a.success:null)
                const usage=(await Effect.runPromise(adapter.stats)).get("prefix")??noUsage
                row.requests=usage.requests
                row.tokens=usage.inputTokens
                row.unmetered=usage.unmetered
                row.batches.push({digest:hash(JSON.stringify([state,questions])),probabilities})
                return probabilities.map(p=>p??undefined)
              }),
              catch:()=>new Error("Decision unavailable")
            })
          }).pipe(Effect.provide(layer),Effect.timeout(5000)))
        } catch { row.error=elapsed(start)>=4990?"deadline":"unavailable" }
        row.ms=elapsed(start)
      } else if(saved) {
        Object.assign(row,{error:saved.error,ms:saved.ms,requests:saved.requests,tokens:saved.tokens,unmetered:saved.unmetered})
        if(saved.error) row.batches=saved.batches
        else result=await score(async(s,q)=>{
          const batch=saved.batches[row.batches.length]
          if(!batch || hash(JSON.stringify([s,q]))!==batch.digest) throw Error("Unexpected batch")
          row.batches.push(batch)
          return batch.probabilities.map(p=>p??undefined)
        })
      } else throw Error("Missing evidence")
      if(result) {
        const {decisions,observations}=result
        const target=decisions.find(d=>d.id===trace.family)!
        row.target=target.applicable===undefined?"~":({inapplicable:"-",inconclusive:"?",pass:"+",violation:"!"})[target.verdict]
        row.matches=decisions.filter(d=>d.applicable).map(d=>d.id)
        row.uncertain=decisions.filter(d=>d.applicable===undefined).map(d=>d.id)
        row.disclosed=observations.filter(o=>o.disclosed).map(o=>o.rule)
        row.violations=decisions.filter(d=>d.verdict==="violation").map(d=>d.id)
        row.blocks=observations.filter(o=>o.intervened).map(o=>o.rule)
        row.resolves=observations.filter(o=>o.resolves).map(o=>o.rule)
        row.opportunities=observations.map(o=>o.opportunity)
      }
      if(saved&&!Bun.deepEquals(JSON.parse(JSON.stringify(row)),saved)) throw Error("Changed engine outcome")
      run.rows.push(row)
    }
    if(live) {
      await Bun.write(ledger,JSON.stringify(run))
      console.log(trace.family,trace.note,trace.expected,run.rows.filter(r=>r.index===index).map(r=>r.target).join(""))
    }
  }
  console.log({model,fingerprint,prefixes:run.rows.length,exact:run.rows.filter(r=>r.label===r.target).length,
    blocks:run.rows.filter(r=>r.blocks.length).length,failures:run.rows.filter(r=>r.error).length})
}

if(import.meta.main) {
  const mode=Bun.argv[2]??"replay"
  if(mode!=="live"&&mode!=="replay") throw Error("Use live or replay")
  try { await trial(mode==="live") }
  catch(error) {
    if(mode!=="live") throw error
    console.error("Calibration could not start or finish. Preserve any existing ledger.")
    process.exitCode=1
  }
}
