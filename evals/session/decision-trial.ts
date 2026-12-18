// A ledger of probability vectors is sufficient to replay every comparison.
// Neither the provider configuration nor exception bodies enter that ledger.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage, planRequests } from "../../src/decision-model.ts"
import { evaluate, frozenSource, compatibleDecision } from "./decision-source.ts"
import type { Ask } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import type { Event, Verdict } from "../../session/types.ts"
import { arms, drafts, graph, holdout, profiles, sizes, workload, type Draft } from "./decision-fixtures.ts"

const model = "gemini-decision-2"
const url = "https://generativelanguage.googleapis.com/v1beta/decisions"
const ledger = import.meta.dir + "/decision-observations.json"
const budget = 1_950_000
const fingerprint = hash((await Promise.all([
  "decision-protocol.md", "decision-fixtures.ts", "decision-trial.ts",
  "../../src/decision-model.ts", "../../session/engine.ts"
].map(file => frozenSource(file)))).join("\0"))

type Batch = {
  id:string; digest:string; bytes:number; requests:number; ms:number
  inputTokens:number; unmetered:number; answers:(number|null)[]
}
type Ledger = {
  fingerprint:string; model:string; bun:string; started:string; finished?:string
  batches:Batch[]; timings:number[]; stopped?: { id:string; reason:string; milliseconds:number }
}
type Mode = "plan" | "live" | "replay"
const elapsed = (start:number) => Math.round((performance.now()-start)*100)/100
const sum = (ns:number[]) => ns.reduce((a,b)=>a+b,0)
export const costs = (bs:Batch[]) => ({
  questions:sum(bs.map(b=>b.answers.length)), requests:sum(bs.map(b=>b.requests)), rounds:bs.length,
  tokens:sum(bs.map(b=>b.inputTokens)), unmetered:sum(bs.map(b=>b.unmetered)),
  bytes:sum(bs.map(b=>b.bytes)), ms:sum(bs.map(b=>b.ms))
})

async function provider() {
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer = DecisionModel.layerFor(endpointTarget({model,url,token}))
  return (state: string, questions: Parameters<Ask>[1]) =>
    Effect.runPromise(Effect.gen(function*() {
      const adapter = yield* DecisionModel
      const result = yield* adapter.ask("trial",state,questions)
      const { requests,inputTokens,unmetered } = (yield* adapter.stats).get("trial") ?? noUsage
      return { requests,inputTokens,unmetered, answers:result.map(r=>Result.isSuccess(r)?r.success:null) }
    }).pipe(Effect.provide(layer),Effect.timeout(90_000)))
}

type Optimization = {
  id:number; family:string; draft:Draft; expected:Verdict; actual:Verdict; known?:Verdict
  matched:boolean; ancestorMiss:boolean; pruned:boolean; cost:ReturnType<typeof costs>
}
type Scaling = {
  size:number; profile:string; arm:string; prefix:number; ms:number; hits:number
  missing:string[]; extra:string[]; pruned:string[]; passed:string[]; breached:string[]
  cost:ReturnType<typeof costs>
}
export async function trial(mode:Mode) {
  if(mode==="live" && await Bun.file(ledger).exists()) throw Error("Keep the existing observation file")
  const data:Ledger = mode==="replay" ? await Bun.file(ledger).json() : {
    fingerprint, model, bun:Bun.version, started:new Date().toISOString(), batches:[], timings:[]
  }
  if(!compatibleDecision(data.fingerprint, fingerprint) || data.model!==model)
    throw Error("Decision protocol or sources changed " + fingerprint)
  const send = mode==="live" ? await provider() : undefined
  const save = async () => {
    if(mode==="live") {
      await Bun.write(ledger,JSON.stringify(data))
      const {requests,tokens,rounds} = costs(data.batches)
      console.log({requests,tokens,rounds})
    }
  }
  let seed = 23047
  function shuffle<A>(values: readonly A[]) {
    const fresh=[...values]
    for(let i=fresh.length-1;i>0;i--) {
      const j=(seed=seed*16807%2147483647)%(i+1)
      ;[fresh[i],fresh[j]]=[fresh[j]!,fresh[i]!]
    }
    return fresh
  }
  let cursor=0, timing=0, charged=0
  const optimization:Optimization[]=[]
  const scaling:Scaling[]=[]
  const halt = Symbol("incomplete")
  function recorder(id:string, cache=new Map<string,Batch>()) {
    const path:Batch[]=[]
    const asked = new Set<string>()
    const ask:Ask = async (state,questions) => {
      const digest=hash(JSON.stringify([state,questions]))
      for(const q of questions) {
        const leaf=/^Match \[([\w-]+)\]/.exec(q.instructions)?.[1]
        if(leaf) asked.add(leaf)
      }
      let batch=cache.get(digest)
      if(!batch) {
        if(mode==="replay") {
          batch=data.batches[cursor++]
          if(!batch && data.stopped?.id===id) throw halt
          if(!batch || batch.id!==id || batch.digest!==digest || batch.answers.length!==questions.length)
            throw Error("Probability ledger out of sync at " + id)
        } else {
          const plan=planRequests(state,questions,{model,format:"gemini"})
          if(plan.oversized.length) throw Error("Oversized question")
          const bytes=sum(plan.requests.map(r=>Buffer.byteLength(r.body)))
          const start=performance.now()
          if(send && charged+bytes>budget) {
            data.stopped={id,reason:"budget",milliseconds:0}
            throw halt
          }
          if(send) {
            try {
              batch={id,digest,bytes,...await send(state,questions),ms:elapsed(start)}
            } catch {
              data.stopped={id,reason:"provider or timeout",milliseconds:elapsed(start)}
              throw halt
            }
          } else {
            // Plan only. Approximate the path through routing, no model quality score.
            const prompt=(JSON.parse(state.split("\n")[1]!) as Event[])[0]!.text!
            const answers=questions.map(q=>{
              const key=/^Match \[([\w-]+)\]/.exec(q.instructions)?.[1]
              return !key || id.startsWith("proposal") || prompt.includes(key) ||
                (["work","studio"].includes(key) && prompt.includes("studio")) ? 1 : 0
            })
            batch={id,digest,bytes,requests:plan.requests.length,ms:0,inputTokens:0,unmetered:plan.requests.length,answers}
          }
          charged+=batch.unmetered ? bytes : batch.inputTokens
          data.batches.push(batch)
        }
        cache.set(digest,batch)
      }
      path.push(batch)
      return batch.answers.map(p=>p??undefined)
    }
    return {ask,path,asked}
  }
  try {
    for(const id of shuffle(holdout.keys().toArray())) {
      const {events,family,expected}=holdout[id]!
      const cache=new Map<string,Batch>()
      for(const draft of shuffle(Object.keys(drafts) as Draft[])) {
        const {ask,path,asked}=recorder("proposal-"+id,cache)
        const [result]=await evaluate(graph(draft),events,ask)
        const cost=costs(path)
        const pruned=!asked.has("approval")
        const flat={...drafts[draft],parents:[]}
        const [leaf]=await evaluate([flat],events,ask)
        const known=expected==="inapplicable" ? undefined :
          (await evaluate([flat],events,(s,q)=>q.every(x=>x.instructions.startsWith("Match")) ?
            Promise.resolve(q.map(()=>1)) : ask(s,q)))[0]?.verdict
        optimization.push({id,family,draft,expected,actual:result!.verdict,matched:!!result!.applicable,
          known,pruned,ancestorMiss:expected!=="inapplicable" && pruned && !!leaf?.applicable,cost})
      }
      await save()
    }
    for(const size of sizes.toReversed()) for(const profile of shuffle(profiles)) {
      const {routes,leaves,events,expected}=workload(size,profile)
      for(const arm of shuffle(arms)) {
        const rules=arm==="C" ? leaves.map(r=>({...r,parents:[]})) : [...routes,...leaves]
        const incremental=arm==="E" ? {model,matches:new Map<string,number>()} : undefined
        const reached=new Set<string>()
        for(const prefix of [1,2]) {
          const {ask,path,asked}=recorder([size,profile,arm,prefix].join("-"))
          const start=performance.now()
          const answers=await evaluate(rules,events.slice(0,prefix),ask,{incremental})
          if(mode!=="replay") data.timings.push(elapsed(start))
          const ms=data.timings[timing++]
          if(ms===undefined) throw Error("Missing evaluation time")
          if(!incremental) reached.clear()
          for(const id of asked) reached.add(id)
          const matched=answers.filter(d=>d.applicable).map(d=>d.id)
          scaling.push({size,profile,arm,prefix,ms,cost:costs(path),
            hits:matched.filter(id=>expected.includes(id)).length,missing:expected.filter(id=>!matched.includes(id)),
            extra:matched.filter(id=>!expected.includes(id)),pruned:expected.filter(id=>!reached.has(id)),
            passed:answers.filter(d=>d.verdict==="pass").map(d=>d.id),
            breached:answers.filter(d=>d.verdict==="violation").map(d=>d.id)})
        }
        await save()
      }
    }
    if(mode==="replay" && (cursor!==data.batches.length || timing!==data.timings.length)) throw Error("Extra observations")
    if(mode==="live") data.finished=new Date().toISOString()
  } catch(error) { if(error!==halt) throw error }
  await save()
  return {optimization,scaling,data}
}

if(import.meta.main) {
  const mode=Bun.argv[2]??"plan"
  if(mode!=="plan" && mode!=="live" && mode!=="replay") throw Error("Expected plan, live or replay")
  try {
    const {data}=await trial(mode)
    console.log({mode,fingerprint,...costs(data.batches),stopped:data.stopped})
    if(data.stopped) process.exitCode=1
  } catch(error) {
    if(mode!=="live") throw error
    console.error("Could not start or complete the authorized trial. Check for an existing ledger and the configured provider.")
    process.exitCode=1
  }
}
