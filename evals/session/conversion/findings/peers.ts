import { Schema } from "effect"
import { Suite,verifyTraces } from "../../../../session/learning-store.ts"
import { prefixes,replay,quietReport,type Suites } from "../../../../session/replay.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import { hash } from "../../../../session/rules.ts"
import { recorded,here,live } from "../../authoring-tree/decision.ts"
import { model,url } from "../../incremental-plan.ts"
import { examples,graph,prior,installed,archived } from "./graph.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
if(!live)await installed()
const ask=await recorded("../conversion/findings/peers")
const old=Object.assign({},...await Promise.all(["../guides/migration/verification","../regression/scope-peers","../conversion/commands/verification","../conversion/commands/peers","../conversion/findings/verification"].map(name=>Bun.file(here(name+".json")).json())))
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
  const combined=await replay(graph,examples,review(),report,"New")
  for (const [id,traces] of examples) for(const t of traces){
    const first=prefixes(t).next().value!
    const got=[...combined.get(first.key)!.sent]
    const expected=t.expect[0]==="inapplicable"?undefined:id
    if(!Bun.deepEquals(got,expected?[expected]:[]))
      throw Error("Unexpected prompt guidance "+id+" "+JSON.stringify(got)+" "+t.events[0]?.text)
  }
  // A pass on a standalone answer cannot prove that a previous mistake
  // was resolved. Require attribution for the explicit correction trace.
  const recovery=examples.get("finding-pass")!.find(t=>t.events.length===3)!
  const last=[...prefixes(recovery)].at(-1)!
  if(!combined.get(last.key)?.decisions.get("finding-pass")?.resolves)throw Error("Uncredited correction")
  const failures:Record<string,string[]>={}
  for(const [name,count] of [["flat",10],["nested",4],["fields",6],["overlap",3],["turn",0]] as const){
    const rejected=quietReport()
    try {
      await replay(await archived(name),suites,review(),rejected,name,{before})
      if(count)throw Error("Review changed result "+name)
    }catch(error){
      if(!count||!(error instanceof Error)||error.message!==count+" unexpected prefix decisions")throw error
    }
    const changes=rejected.filter(line=>line.includes(" | Preserve "))
    failures[name]=changes
    console.log(name,changes)
    if(changes.length!==count)throw Error("Different regression count "+name)
  }
  const data={...await Bun.file(import.meta.dir+"/peers.json").json(),...old}
  const usage=groups.map(calls=>({
    requests:calls.reduce((n,k)=>n+data[k].requests,0),tokens:calls.reduce((n,k)=>n+data[k].tokens,0)
  }))
  const file=Bun.file(import.meta.dir+"/usage.json")
  const results={failures,usage:Object.fromEntries(["prior","expanded","new","flat","nested","fields","overlap","turn"].map((label,i)=>[label,usage[i]]))}
  console.log("Input usage by graph",results)
  if(live&&!await file.exists())await Bun.write(file,JSON.stringify(results,null,2)+"\n")
  if(!Bun.deepEquals(await Bun.file(file.name!).json(),results))throw Error("Review changed inference usage")
  console.log("Verified",graph.length,"nodes",combined.size,"prefixes")
} finally {
  for(const line of report){
    const columns=line.split(" | ")
    if(columns.at(-2)!==columns.at(-1))console.log(line)
  }
}
