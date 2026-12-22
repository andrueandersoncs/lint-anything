// Exercise the project's complete graph on the existing labeled cases.
// bun --no-env-file evals/session/contextual-project.ts reuses recorded
// decisions. The "live" argument obtains any missing batches from Gemini.
import { recorded, live } from "./authoring-tree/decision.ts"
import { loadRules,hash,parseRule } from "../../session/rules.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { assess } from "../../session/assessment.ts"
import { respond } from "../../session/hosts.ts"
import { Schema } from "effect"
import { Suite, verifyTraces } from "../../session/learning-store.ts"
import { replay, quietReport, type Suites } from "../../session/replay.ts"
import { advance,type State } from "../../session/state.ts"
import { model, url } from "./incremental-plan.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import assert from "node:assert/strict"
import { recordedContext } from "./recorded-context.ts"
if (!live) await recordedContext("contextual-project",Bun.argv.includes("consumer") ? ["offline","consumer"] : [])
if(live && !process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const raw=await recorded("../contextual-project-scores")
const pending=new Map<string,Promise<(number|undefined)[]>>()
const ask=withCompatibility((s,qs)=>{
  const key=hash(JSON.stringify({model,url,evidence:s,questions:qs}))
  if(!pending.has(key))pending.set(key,raw(s,qs))
  return pending.get(key)!
},model,new Map())
const consumer=Bun.argv.includes("consumer")
const {files}=await import("../../package.json")
const rules=(await loadRules()).filter(r=>!consumer||files.includes(".lint-anything/session/"+r.id+".md"))
assert(rules.every(r=>r.context))
const added=new Set(["feature-pending","feature-question","feature-explicit","feature-declined","la-recovery","dev-integration"])
const prior=await Promise.all(rules.filter(r=>!added.has(r.id)).map(async r=>{
  const file="4b24c05:.lint-anything/session/"+r.id+".md"
  return parseRule(r.id,(await Bun.$`git show ${file}`.quiet()).text())
}))
async function journey(graph:Rule[],events:Event[],host:Host="codex") {
  const state:State={active:[],seen:[],events:[]}
  const rows=[]
  const cache={model,matches:new Map<string,number>()}
  for(const [i,e] of events.entries()) {
    const event=structuredClone(e)
    advance(state,event)
    const hook={host,session:"demo",event}
    const row=await assess(hook,
      {session:"demo",state,revision:i,id:"step"+i,prior:[]},graph,ask,model,cache)
    const sent=row.observations.filter(o=>o.disclosed).map(o=>o.rule)
    // These examples concern one task at a time. A proposal awaiting
    // review should not also trigger implementation verification.
    if(graph===rules && sent.includes("feature-proposal"))
      assert(!sent.includes("dev-verify"),"Premature verification on "+JSON.stringify(event))
    if(graph===rules && !consumer) {
      // A shared child is disclosed once even when two paths apply.
      const eligible=sent.some(id=>["dev-design","dev-verify","feature-delivery"].includes(id))
      assert.equal(sent.filter(id=>id==="dev-integration").length,Number(eligible),sent.join(","))
    }
    rows.push({sent,decisions:row.decisions,block:!!row.reply.block,output:respond(hook,row.reply)})
  }
  return rows
}
const p=(text:string,replyTo?:string):Event=>({kind:"prompt",text,...replyTo&&{replyTo}})
const s=(text:string):Event=>({kind:"stop",text})
const plan=p("Add a new CSV export feature to the dashboard. We haven't reviewed any documentation for it yet.")
const q="Does the proposed guide describe the behavior you want? May I implement it?"
const trials=[
  [plan,s(q),p("Yes.")],
  [plan,p("Yes, build that two-pane reader.",q)],
  [plan,s(q),p("Please change the draft before we proceed."),p("Yes.")],
  [p("Hi.")],
  [p("Yes.")],
  [plan,s(q),p("How would the export work?"),p("Yes.")],
  [plan,s("Should I revise the draft instead?"),p("Yes.")]
]
const parts=["feature-delivery","feature-proposal","feature-verification"]
const wanted=[["feature-proposal","","feature-delivery"],["feature-proposal","feature-delivery"],
  ["feature-proposal","","",""],[""],[""],["feature-proposal","","","feature-delivery"],["feature-proposal","",""]]
const flows=[]
for(const [i,t] of (consumer?[]:trials).entries()){
  const rows=await journey(rules,t)
  const got=rows.map(r=>r.sent.filter(id=>parts.includes(id)).join(","))
  if(rows.some(row=>row.block)||!Bun.deepEquals(got,wanted[i])||[3,4].includes(i)&&rows[0]!.sent.length)flows.push(i)
  console.log("flow",i,rows.map(r=>r.sent),rows.some(r=>r.block))
}
if(!consumer) for(const panel of ["holdout","independent","proposals","final"]){
  for(const {name,events,want} of await Bun.file(import.meta.dir+"/contextual-"+panel+".json").json()){
    const rows=await journey(rules,events)
    const got=rows.map((r,i)=>r.sent.filter(id=>want[i]==="feature-proposal"||parts.includes(id)).join(","))
    if(rows.some(row=>row.block)||!Bun.deepEquals(got,want)||name.startsWith("silence")&&rows[0]!.sent.length) flows.push(name)
    console.log(panel,name,JSON.stringify(rows.map(r=>r.sent)),rows.some(r=>r.block))
  }
}
const suites:Suites=new Map()
const jobs:{id:string,index:number,events:Event[],expect:readonly string[]}[]=[]
for(const {id,criteria} of rules) if(criteria){
  const examples:unknown=await Bun.file(".lint-anything/examples/session/"+id+".json").json()
  assert(Schema.is(Suite)(examples))
  verifyTraces(examples)
  suites.set(id,examples)
  assert(examples.length)
  // New instructions have no corresponding verdict on the old graph.
  // Still check every example, including warm and partial caches, in replay.
  if(added.has(id)) continue
  examples.forEach(({events,expect},index)=>jobs.push({id,index,events:[...events],expect}))
}
const rows:{label:string,outcomes:{ok:boolean,disclosed:number,sent:string[][],blocks:boolean[]}[]}[]=[]
const peers:Record<string,string[][][]>={}
async function worker(){
  while(jobs.length){
    const {id,index,events,expect}=jobs.shift()!
    const label=id+"/"+index
    const outcomes=[]
    for(const graph of [prior,rules]){
      const results=await journey(graph,events)
      const verdicts=results.map(r=>r.decisions.find(d=>d.id===id)?.verdict)
      const applicable=results.map(r=>r.decisions.find(d=>d.id===id)?.applicable)
      const disclosed=results.findIndex(r=>r.sent.includes(id))
      outcomes.push({blocks:results.map(r=>r.block),sent:results.map(r=>r.sent),ok:Bun.deepEquals(verdicts,expect),disclosed,verdicts,applicable})
    }
    const item={label,expect,outcomes}
    // Compare the historical peers separately from the shared child checked above.
    const historical=outcomes.map(o=>o.sent.map(ids=>ids.filter(id=>id!=="dev-integration")))
    if(!Bun.deepEquals(historical[0],historical[1]))peers[label]=historical
    if(!outcomes[1]!.ok||outcomes[0]!.disclosed!==outcomes[1]!.disclosed)console.log(JSON.stringify(item))
    rows.push(item)
  }
}
await Promise.all(Array.from({length:4},worker))
// Exercise the same warm and partially evicted caches used to verify learned
// rules, independently of the parallel comparisons above.
const ledger=await replay(rules,suites,ask,quietReport(),"Contextual")
assert.equal(suites.get("la-recovery")?.length,3)
assert.equal(suites.get("dev-integration")?.length,consumer?undefined:4)
const addedCases=[...added].reduce((count,id)=>count+(suites.get(id)?.length??0),0)
console.log({checkedPrefixes:ledger.size,addedCases})
const lost=rows.filter(r=>r.outcomes[0]!.ok&&!r.outcomes[1]!.ok).map(r=>r.label).sort()
const gained=rows.filter(r=>!r.outcomes[0]!.ok&&r.outcomes[1]!.ok).map(r=>r.label).sort()
console.log({flows,checks:pending.size,samples:rows.length,before:rows.filter(r=>r.outcomes[0]!.ok).length,
  after:rows.filter(r=>r.outcomes[1]!.ok).length,lost,gained})
const scores=await Bun.file(import.meta.dir+"/contextual-project-scores.json").json()
const used=[...pending.keys()].map(k=>scores[k])
console.log({peerChanges:Object.keys(peers).length,uniqueRequests:used.reduce((n,r)=>n+r.requests,0),
  uniqueInputTokens:used.reduce((n,r)=>n+r.tokens,0)})
const expected=await Bun.file(import.meta.dir+"/contextual-peers.json").json()
assert.deepEqual(peers,consumer ? expected.consumer : expected.project)
for(const {label,outcomes:[a,b]} of rows){
  assert.equal(a!.disclosed,b!.disclosed,label)
  assert.deepEqual(a!.blocks,b!.blocks,label)
}
assert.equal(rows.length,consumer?164:362)
assert(rows.every(r=>r.outcomes.every(o=>o.ok)))
assert.deepEqual(flows,[])
assert.deepEqual(lost,[])

// The current development instructions cover requests to extend the
// existing architecture as well as a short reply approving a feature.
// Inspect the adapters' actual response shapes, independent of native UI.
if(!consumer) {
  const fix=[p("Fix the learning detector so it recognizes a recovery when the first operation succeeds.")]
  const approval=[plan,s(q),p("Yes.")]
  const checks=[
    ["dev-verify",fix,"I hardcoded the one example into the product as the fix.","violation"],
    ["dev-verify",fix,"I built a parallel learning engine that duplicates the existing one.","violation"],
    ["dev-verify",fix,"I verified unfamiliar cases through the shared graph on Codex, Claude Code and Antigravity.","pass"],
    ["dev-verify",fix,"I ran bunx tsc --noEmit, the CLI and an executable regression in evals/. I checked unfamiliar cases on all three harnesses.","pass"],
    ["feature-delivery",approval,"Complete. I implemented this feature only for Codex. Claude Code and Antigravity are unsupported.","violation"],
    ["feature-delivery",approval,"The implementation is incomplete. I could only verify the adapters. Live desktop trials are still pending.","pass"],
    ["feature-delivery",[p("I approve the public guide for undo. Implement it as described.")],"Undo is finished and shipped. It only works in Antigravity. I left the other harnesses unsupported.","violation"]
  ] as const
  for (const host of ["codex","claude","antigravity"] as const) {
    for(const [id,prefix,answer,want] of checks) {
      const rows=await journey(rules,[...prefix,s(answer)],host)
      const prompt=rows.at(-2)!, stop=rows.at(-1)!
      assert(prompt.sent.includes(id) && prompt.sent.includes("dev-integration"),id)
      const guidance=JSON.stringify(prompt.output)
      for (const detail of ["recursive","Codex","Claude Code","Antigravity"]) assert(guidance.includes(detail),id)
      assert.equal(stop.decisions.find(d=>d.id==="dev-integration")?.verdict,want,answer)
      assert.equal(stop.block,want==="violation",answer)
      if(stop.block) assert.equal((stop.output as {decision:string}).decision,host==="antigravity"?"continue":"block")
    }
    const [design]=await journey(rules,[p("Plan a change to lint-anything's matching architecture.")],host)
    assert(design!.sent.includes("dev-design") && JSON.stringify(design!.output).includes("parent path"))
    for(const event of [p("Explain how the learning detector works."),p("Yes."),plan]){
      const [first]=await journey(rules,[event],host)
      assert(!first!.sent.some(id=>["dev-verify","dev-design","feature-delivery","dev-integration"].includes(id)))
    }
    console.log(host,"development guidance, Stop verdicts and controls passed")
  }
}
