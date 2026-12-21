import { Schema } from "effect"
import { Suite,verifyTraces } from "../../../session/learning-store.ts"
import { prefixes,replay,quietReport,type Suites } from "../../../session/replay.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { hash,serialize } from "../../../session/rules.ts"
import { recorded,here,live } from "../authoring-tree/decision.ts"
import { model,url } from "../incremental-plan.ts"
import type {Rule} from "../../../session/types.ts"
import type {Ask} from "../../../session/model.ts"
import {basename} from "node:path"

export async function comparePeers(dir:string,prior:Rule[],graph:Rule[],verified:{examples:unknown},id:string,
  installed:()=>Promise<Rule[]>,extra:string[],labels:{
    newDisclosures?:string[]
    exclusions?:{peer:string;prefixes:string[]}
  },
  rejected?:(suites:Suites,review:()=>Ask,before:Awaited<ReturnType<typeof replay>>)=>Promise<void>){
  const folder=basename(dir)
  if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
  const ask=await recorded("../conversion/"+folder+"/peers")
  const old=Object.assign({},...await Promise.all(["../guides/migration/verification","../regression/scope-peers","../conversion/commands/verification","../conversion/commands/peers","../conversion/findings/verification","../conversion/findings/peers","../conversion/lookup/verify",...extra.map(name=>"../conversion/"+name)].map(name=>Bun.file(here(name+".json")).json())))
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
    // A former near miss for one rule can be a positive example for a
    // different rule. Require the newly labeled disclosure at that exact
    // prompt, while preserving every prior disclosure.
    const expected=new Map(before)
    for(const text of labels.newDisclosures??[]){
      const key=JSON.stringify([{kind:"prompt",text}])
      const row=before.get(key)
      if(!row || row.decisions.has(id)) throw Error("Invalid new disclosure label")
      expected.set(key,{...row,sent:new Set([...row.sent,id])})
    }
    // Allow only the recorded uncertain -> excluded changes. Never waive
    // a known decision, delivery, intervention or correction.
    if(labels.exclusions){
      const {peer,prefixes}=labels.exclusions
      const changes=new Set(prefixes)
      for(const [key,row] of expected){
        if(!changes.delete(hash(key)))continue
        const prior=row.decisions.get(peer)
        if(!prior||prior.applicable!==undefined||prior.verdict!=="inconclusive"||prior.resolves||row.sent.has(peer))
          throw Error("Expected an uncertain peer at "+hash(key))
        const decisions=new Map(row.decisions)
        decisions.set(peer,{...prior,applicable:false,verdict:"inapplicable"})
        expected.set(key,{...row,decisions})
      }
      if(changes.size)throw Error("Missing labeled prefixes")
      console.log(peer,prefixes.length,"uncertain decisions must now be excluded")
    }
    await replay(graph,suites,review(),report,"Expanded",{before:expected})
    console.log("Preserved", [...suites.values()].flat().length,"existing traces")
    const examples=Schema.decodeUnknownSync(Suite)(verified.examples)
    verifyTraces(examples)
    const next=new Map([[id,examples]])
    const combined=await replay(graph,next,review(),report,folder)
    for(const trace of examples) {
      const steps=[...prefixes(trace)]
      if(combined.get(steps[0]!.key)?.sent.has(id)!==(trace.expect[0]!=="inapplicable"))
        throw Error("Changed guidance timing")
      if(steps.length===3&&!combined.get(steps[2]!.key)?.decisions.get(id)?.resolves)
        throw Error("Uncredited correction")
    }
    await rejected?.(suites,review,before)
    const data={...await Bun.file(dir+"/peers.json").json(),...old}
    const usage=groups.slice(0,3).map(calls=>({
      requests:calls.reduce((n,k)=>n+data[k].requests,0),tokens:calls.reduce((n,k)=>n+data[k].tokens,0)
    }))
    console.log("Prior, expanded, new examples",usage)
    const file=Bun.file(dir+"/usage.json")
    if(live&&!await file.exists())await Bun.write(file,JSON.stringify(usage,null,2)+"\n")
    if(!Bun.deepEquals(await Bun.file(file.name!).json(),usage))throw Error("Review changed usage")
    if(!live){
      const snapshot=(rules:typeof graph)=>rules.map(r=>[r.id,serialize(r)])
      if(!Bun.deepEquals(snapshot(graph),snapshot(await installed())))throw Error("Different installed graph")
      if(!Bun.deepEquals(examples,await Bun.file(".lint-anything/examples/session/" + id + ".json").json()))
        throw Error("Incorrect deployed examples")
    }
  } finally {
    for(const line of report)if(line.split(" | ").at(-1)!==line.split(" | ").at(-2))console.log(line)
  }
}
