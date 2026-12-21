// Exercise every active instruction at every labeled prefix. Replay checks
// the complete decisions and state again with warm and partially evicted caches.
import { files } from "../../../package.json"
import { beforeRetirement } from "../authoring-tree/evaluation/baseline.ts"
import { Schema } from "effect"
import { Suite, verifyTraces } from "../../../session/learning-store.ts"
import { replay, quietReport, type Suites } from "../../../session/replay.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import { recorded, live } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const consumer=Bun.argv.includes("consumer")
const graph=(await loadRules()).filter(r=>!consumer||files.includes(".lint-anything/session/"+r.id+".md"))
const name=consumer?"consumer":"self-host"
const ask=await recorded("../regression/"+name)
const suites:Suites=new Map()
for(const {id,criteria} of graph) if(criteria) {
  const suite=Schema.decodeUnknownSync(Suite)(await Bun.file(".lint-anything/examples/session/"+id+".json").json())
  verifyTraces(suite)
  suites.set(id,suite)
}
const log=quietReport()
const keys:string[]=[]
const avoided:string[]=[]
const judge=withCompatibility(async(e,q)=>{
  keys.push(hash(JSON.stringify({model,url,evidence:e,questions:q})))
  return ask(e,q)
},hash(url+" "+model),new Map())
try {
  const ledger=await replay(graph,suites,judge,log,"Installed",undefined,(e,q)=>{
    if (q.every(x=>x.instructions.startsWith("Match ["))) avoided.push(hash(JSON.stringify({model,url,evidence:e,questions:q})))
  })
  const data=await Bun.file(import.meta.dir+"/"+name+".json").json()
  const used=keys.slice()
  for (const k of avoided) {
    const i=used.indexOf(k)
    if(i<0)throw Error("Unknown saved batch")
    used.splice(i,1)
  }
  const tokens=used.reduce((n,k)=>n+data[k].tokens,0)
  const requests=used.reduce((n,k)=>n+data[k].requests,0)
  if (model!=="gemini-decision-2"||!Number.isSafeInteger(tokens)||!Number.isSafeInteger(requests))
    throw Error("Unknown rate or usage")
  console.log({rules:suites.size,prefixes:ledger.size,requests,tokens,estimatedInputUSD:tokens/1e7,saved:avoided.length})
  const sent=new Map([...ledger].map(([k,r])=>[hash(k),[...r.sent].sort()]))
  const visible=[...sent].filter(([,ids])=>ids.length)
  const output=Object.fromEntries(visible)
  const expected=consumer?"7a4f66d8e3591eee":"f3d75a1d2eba1a44"
  if (hash(JSON.stringify(output))!==expected) throw Error("Review changed guidance "+JSON.stringify(output))
  console.log("Prefixes with guidance",visible.length)
  if (!consumer) {
    const prior=await beforeRetirement()
    const oldSuites=new Map(prior.filter(r=>r.criteria).map(r=>[r.id,suites.get(r.id)!]))
    const names=["guides/migration/verification","regression/scope-peers","conversion/commands/verification",
      "conversion/commands/peers","conversion/findings/verification","conversion/findings/peers",
      "conversion/lookup/verify","conversion/lookup/peers","conversion/diagnosis/verify","conversion/diagnosis/peers",
      "regression/practice-scores","regression/practice-peers"]
    const records=Object.assign({},...await Promise.all(names.map(n=>Bun.file(import.meta.dir+"/../"+n+".json").json())))
    const oldJudge=withCompatibility(async(e,q)=>{
      const key=hash(JSON.stringify({model,url,evidence:e,questions:q}))
      if(!records[key])throw Error("Missing baseline "+key)
      return records[key].scores
    },hash(url+" "+model),new Map())
    const old=await replay(prior,oldSuites,oldJudge,log,"Reference")
    const changes:string[]=[]
    for (const [key,previous] of old){
      const current=ledger.get(key)!
      for(const [id,d] of previous.decisions) {
        const next=current.decisions.get(id)!
        if(d.applicable!==next.applicable || d.verdict!==next.verdict || d.resolves!==next.resolves ||
          current.sent.has(id)!==previous.sent.has(id))
          changes.push([id,hash(key),d.applicable,next.applicable,d.verdict,next.verdict,d.resolves,next.resolves,previous.sent.has(id),current.sent.has(id)].join(" "))
      }
    }
    // Explicitly review every change, including abstentions on unrelated
    // tasks. Never let aggregate gains hide an existing lost disclosure.
    const expected=await Bun.file(import.meta.dir+"/retirement-deltas.json").json()
    if(!Bun.deepEquals(expected,changes))throw Error("Unexpected peer changes "+JSON.stringify(changes))
    console.log("Prior prefixes",old.size,"reviewed changes",changes.length)
  }
  for(const [id,suite] of suites) if(id.startsWith("dev-")||id.startsWith("la-")) {
    for(const trace of suite){
      const prefix=JSON.stringify([trace.events[0]])
      if(ledger.get(prefix)!.sent.has(id)!==(trace.expect[0]!=="inapplicable")) throw Error("Wrong disclosure "+id)
    }
  }
  if(ledger.get(JSON.stringify([{kind:"prompt",text:"Hi there!"}]))!.sent.size) throw Error("Greeting triggered guidance")
} finally {
  for(const line of log)if(line.split(" | ").at(-1)!==line.split(" | ").at(-2))console.log(line)
}
