// Preflight the revised rule wording against every previous miss and control.
// No observation in this script contributes to the new paired time estimate.
import {Config, Effect, Result} from "effect"
import {DecisionModel, endpointTarget, planRequests} from "../../src/decision-model.ts"
import {assess} from "../../session/runtime.ts"
import {hash} from "../../session/rules.ts"
import {advance, type State} from "../../session/state.ts"
import {model, url, fixture, sample, type Pair} from "./incremental-plan.ts"
import {diagnostics} from "./incremental-sources.ts"
import {completeIdScope, membershipScope, moduleScope, planningScope, softwareScope} from "./incremental-software.ts"
import {trial} from "./incremental-trial.ts"

const live = Bun.argv[2] === "live"
const name = Bun.argv[3] ?? "misses"
if (!["misses","directives","membership","planning","remaining","complete"].includes(name)) throw Error("Unknown cohort")
const path = Bun.file(import.meta.dir + "/incremental-" + name + ".json")
if (live && await path.exists()) throw Error("Preserve earlier calls")

type Batch = {digest: string; scores:(number|null)[]; requests:number; tokens:number}
type Record = {id:string; prefix:number; ms:number; batches:Batch[]; matched:string[]; disclosed:string[]; exact:boolean}
const source = hash((await Promise.all(["incremental-software.ts","incremental-development.ts"].map(p=>Bun.file(import.meta.dir+"/"+p).text()))).join("\0"))
const data:{model:string; source:string; rows:Record[]} = live ? {model,source,rows:[]} : await path.json()
const archived = data.source===diagnostics.original[name] && source===diagnostics.replay
if(data.model!==model || data.source!==source && !archived) throw Error("Changed model or revision")
const layer = live ? DecisionModel.layerFor(endpointTarget({model,url,token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))})) : undefined
let at = 0, tokens = 0
async function replay(p:Pair, control=false) {
  const {events,rules} = fixture(p,control?"controls":"initial")
  if(name==="misses") softwareScope(rules)
  else if(name==="directives") moduleScope(rules)
  else if(name==="membership") membershipScope(rules)
  else if(name==="complete") completeIdScope(rules)
  else planningScope(rules)
  const id = (control?"control ":"") + p.domain.name
  const state: State = {events:[], active:[], seen:[]}
  const session = hash(id)
  const cache = {model, matches:new Map<string,number>()}
  for(const [prefix,event] of events.entries()) {
    const saved = data.rows[at++]
    const batches:Batch[]=[]
    const start = performance.now()
    advance(state,event)
    const result = await assess({host:"codex", session,event},
      {session, state,id:hash(session+prefix),prior:[],revision:prefix+1},rules,async (text,qs)=>{
        const digest = hash(JSON.stringify([text,qs]))
        const plan = planRequests(text,qs,{model,format:"gemini"})
        const bytes = plan.requests.reduce((n,r)=>n+Buffer.byteLength(r.body),0)
        if(tokens+bytes>5_000_000 || plan.oversized.length) throw Error("Budget")
        const b = layer ? await Effect.runPromise(Effect.gen(function*(){
          const api = yield* DecisionModel
          const answers = yield* api.ask("scope",text,qs)
          const usage = (yield* api.stats).get("scope")!
          if(!usage || usage.unmetered) throw Error("Unmetered")
          return {digest, scores:answers.map(a=>Result.isSuccess(a)?a.success:null), requests:usage.requests,tokens:usage.inputTokens}
        }).pipe(Effect.provide(layer),Effect.timeout(90000))).catch(()=>{throw Error("Decision unavailable")})
          : saved?.batches[batches.length]
        if(!b || digest!==b.digest || qs.length!==b.scores.length || b.requests!==plan.requests.length) throw Error("Changed batch")
        batches.push(b)
        tokens+=b.tokens
        return b.scores.map(s=>s??undefined)
      },model,cache)
    const ms = saved?.ms ?? Math.round(performance.now()-start)
    const matched = result.decisions.filter(d=>d.applicable).map(d=>d.id).sort()
    const disclosed = result.observations.filter(o=>o.disclosed).map(o=>o.rule).sort()
    const exact = Bun.deepEquals(matched,p.expected) && Bun.deepEquals(disclosed,prefix?[]:p.expected) &&
      !result.reply.block && !result.decisions.some(d=>d.verdict==="pass" || d.verdict==="violation" || d.resolves) &&
      !batches.some(b=>b.scores.includes(null))
    const row = {id,prefix,ms,batches,matched,disclosed,exact}
    if(live) data.rows.push(row)
    else if(!Bun.deepEquals(row,saved)) throw Error("Changed output")
  }
  if(live) await Bun.write(path,JSON.stringify(data)+"\n")
}
const rest:Pair[]=[]
const priorErrors = new Set<string>()
if(name==="complete") {
  const prior = await Bun.file(import.meta.dir + "/incremental-remaining.json").json()
  for (const row of prior.rows) if (!row.exact) priorErrors.add(row.id)
}
for (const study of ["initial","holdout"] as const) {
  const prior = await trial("replay", study)
  for (const p of await sample(study)) {
    const failed = prior.rows.some(r => r.index===p.index && !r.exact)
    if (name==="complete" && !failed && !priorErrors.has(p.domain.name)) rest.push(p)
    else if (name==="complete" || failed === (name!=="remaining")) await replay(p)
  }
}
if (name!=="remaining") for(const p of await sample("controls")) await replay(p,true)
if(!data.rows.some(r=>!r.exact || r.ms>5000)) for(const p of rest) await replay(p)
if(data.rows.length!==at) throw Error("Extra rows")
const errors=data.rows.filter(r=>!r.exact || r.ms>5000).map(r=>[r.id,r.prefix,r.matched,r.ms])
console.log({name,source,events:at,tokens,instructions:data.rows.reduce((n,r)=>n+r.disclosed.length,0),errors})
if(errors.length && (live || !archived)) process.exitCode=1
