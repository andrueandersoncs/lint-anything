import { Schema } from "effect"
import { Suite,verifyTraces } from "../../../../session/learning-store.ts"
import { prefixes,replay,quietReport,type Suites } from "../../../../session/replay.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import { hash } from "../../../../session/rules.ts"
import { recorded,here,live } from "../../authoring-tree/decision.ts"
import { model,url } from "../../incremental-plan.ts"
import broad from "./broad.json"
import narrow from "./narrow.json"
import { graph,prior,expand } from "./graph.ts"
import verified from "./verified.json"
import {loadRules,serialize} from "../../../../session/rules.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/lookup/peers")
const old=Object.assign({},...await Promise.all(["../guides/migration/verification","../regression/scope-peers","../conversion/commands/verification","../conversion/commands/peers","../conversion/findings/verification","../conversion/findings/peers","../conversion/lookup/verify"].map(name=>Bun.file(here(name+".json")).json())))
const groups:string[][]=[]
function review(){
  const calls:string[]=[]
  groups.push(calls)
  return withCompatibility(async (evidence,questions)=>{
    const key=hash(JSON.stringify({model,url,evidence,questions}))
    calls.push(key)
    return old[key]?.scores ?? ask(evidence,questions)
  },hash(url+" "+model),new Map())
}
const suites:Suites=new Map()
for(const rule of prior) if(rule.criteria){
  const suite=Schema.decodeUnknownSync(Suite)(await Bun.file(".lint-anything/examples/session/"+rule.id+".json").json())
  verifyTraces(suite)
  suites.set(rule.id,suite)
}
const report=quietReport()
try {
  const before=await replay(prior,suites,review(),report,"Baseline")
  console.log("Baseline",prior.length,"nodes",before.size,"prefixes")
  await replay(graph,suites,review(),report,"Expanded",{before})
  console.log("Preserved", [...suites.values()].flat().length,"existing traces")
  const examples=Schema.decodeUnknownSync(Suite)(verified.examples)
  verifyTraces(examples)
  const next=new Map([["finding-rule",examples]])
  const combined=await replay(graph,next,review(),report,"Lookup")
  for(const trace of examples) {
    const steps=[...prefixes(trace)]
    if(combined.get(steps[0]!.key)?.sent.has("finding-rule")!==(trace.expect[0]!=="inapplicable"))
      throw Error("Changed guidance timing")
    if(steps.length===3&&!combined.get(steps[2]!.key)?.decisions.get("finding-rule")?.resolves)
      throw Error("Uncredited correction")
  }
  for (const [candidate,peer,keys] of [
    [broad,"guide-two",["1af5a769d9c4c289"]],
    [narrow,"rule-false-positive",["48b1304081ff3cf6","3f47d95d92e81fae","69d6fa1f8dd22603"]]
  ] as const) {
    const differences=quietReport()
    try {
      await replay(expand(candidate),suites,review(),differences,"Trial",{before})
      throw Error("Previously rejected graph has changed")
    }catch(error){
      if(!(error instanceof Error)||error.message!==keys.length+" unexpected prefix decisions")throw error
    }
    const changed=differences.filter(line=>line.includes(" | Preserve "))
    const verdict=candidate===broad?"inapplicable | inconclusive":"inconclusive | inapplicable"
    if(!Bun.deepEquals(changed,keys.map(key=>["Trial",peer,key,"Preserve "+verdict].join(" | "))))
      throw Error("Unexpected peer changes "+changed.join(", "))
  }
  const data={...await Bun.file(import.meta.dir+"/peers.json").json(),...old}
  const usage=groups.slice(0,3).map(calls=>({
    requests:calls.reduce((n,k)=>n+data[k].requests,0),tokens:calls.reduce((n,k)=>n+data[k].tokens,0)
  }))
  console.log("Prior, expanded, lookup",usage)
  const file=Bun.file(import.meta.dir+"/usage.json")
  if(live&&!await file.exists())await Bun.write(file,JSON.stringify(usage,null,2)+"\n")
  if(!Bun.deepEquals(await Bun.file(file.name!).json(),usage))throw Error("Review changed usage")
  if(!live){
    const snapshot=(rules:typeof graph)=>rules.map(r=>[r.id,serialize(r)])
    if(!Bun.deepEquals(snapshot(graph),snapshot(await loadRules())))throw Error("Different installed graph")
    if(!Bun.deepEquals(examples,await Bun.file(".lint-anything/examples/session/finding-rule.json").json()))
      throw Error("Incorrect deployed examples")
  }
} finally {
  for(const line of report)if(line.split(" | ").at(-1)!==line.split(" | ").at(-2))console.log(line)
}
