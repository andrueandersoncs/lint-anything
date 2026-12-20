import { Schema } from "effect"
import { Suite,verifyTraces } from "../../../../session/learning-store.ts"
import { prefixes,replay,quietReport,type Suites } from "../../../../session/replay.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import { hash } from "../../../../session/rules.ts"
import { recorded,here,live } from "../../authoring-tree/decision.ts"
import { model,url } from "../../incremental-plan.ts"
import { examples,graph,prior,installed,archived } from "./graph.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
await installed()
const ask=await recorded("../conversion/commands/peers")
const old=Object.assign({},...await Promise.all(["../guides/migration/verification","../regression/scope-peers","../conversion/commands/verification"].map(name=>Bun.file(here(name+".json")).json())))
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
  // Some near misses for one practice explicitly request another.
  const crossovers = new Map([
    ["Give a command to bundle data.ts for distribution.","guide-build"],
    ["Give the command to execute main.ts without bundling.","guide-source"],
    ["Give the command to run format.ts directly.","guide-source"],
    ["Give the command for the package.json script named prettier.","guide-script"]
  ])
  for (const [id,traces] of examples) for(const t of traces){
    const first=prefixes(t).next().value!
    const got=[...combined.get(first.key)!.sent]
    const expected=t.expect[0]==="inapplicable"?crossovers.get(t.events[0]!.text!):id
    if(!Bun.deepEquals(got,expected?[expected]:[]))
      throw Error("Unexpected prompt guidance "+id+" "+JSON.stringify(got)+" "+t.events[0]?.text)
  }
  const data={...await Bun.file(import.meta.dir+"/peers.json").json(),...old}
  console.log("Requests and input tokens for prior, expanded and new panels",groups.map(calls=>({
    requests:calls.reduce((n,k)=>n+data[k].requests,0),tokens:calls.reduce((n,k)=>n+data[k].tokens,0)
  })))
  console.log("Verified",graph.length,"nodes",combined.size,"prefixes")
  // Reproduce the first rejected versions. The source snapshots and
  // ledgers pin the exact requests, including the order in each batch.
  const lost=["48b1304081ff3cf6","3f47d95d92e81fae","69d6fa1f8dd22603"]
  const extra="3dd9e34e981a0e0e"
  for(const [name,expected] of [["initial",[extra]],["narrowed",[extra,...lost]],["binary-only",lost]] as const){
    const rules=await archived(name)
    const failed=quietReport()
    try {
      await replay(rules,suites,review(),failed,name,{before})
      throw Error("Unexpected success "+name)
    } catch(error) {
      if (!(error instanceof Error) || error.message!==expected.length+" unexpected prefix decisions") throw error
    }
    const changes=failed.filter(row=>row.includes(" | Preserve ")).map(row=>row.split(" | ")[2]!)
    console.log(name,changes)
    if(!Bun.deepEquals(changes.toSorted(),expected.toSorted()))throw Error("Changed rejection "+name)
  }
} finally {
  for(const line of report){
    const columns=line.split(" | ")
    if(columns.at(-2)!==columns.at(-1))console.log(line)
  }
}
