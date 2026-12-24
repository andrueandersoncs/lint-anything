// Exercise the project's complete graph on the existing labeled cases.
// bun --no-env-file evals/session/contextual-project.ts reuses recorded
// decisions with their original source revisions. "live" compares this
// checkout with the pre-restructuring graph on the same current examples.
import { reviewEvidence, withModel, type Ask } from "../../session/model.ts"
import { withTrace } from "../../src/trace-scope.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import { loadRules,hash,parseRule } from "../../session/rules.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { assess } from "../../session/assessment.ts"
import { respond } from "../../session/hosts.ts"
import { decodeSuite, verifyTraces } from "../../session/learning-store.ts"
import { baselineFor, defects, replay, quietReport, type Suites } from "../../session/replay.ts"
import { advance,type State } from "../../session/state.ts"
import type { Event, Host, Rule } from "../../session/types.ts"
import assert from "node:assert/strict"
import { recordedContext } from "./recorded-context.ts"
const consumer=Bun.argv.includes("consumer")
if (Bun.argv[2]!=="live") await recordedContext("contextual-project",consumer ? ["offline","consumer"] : [])

const {files}=await import("../../package.json")
const rules=(await loadRules()).filter(r=>!consumer||files.includes(".lint-anything/session/"+r.id+".md"))
assert(rules.every(r=>r.context))
// Read the entire reference graph in its original order. A new node has
// no corresponding path at the reference revision. Its labels and peer
// effects are still checked by the complete replay below.
const base="7b9ca4ebf089f57642f56fe47c6d006378bdf645"
const manifest=JSON.parse((await Bun.$`git show ${base+":package.json"}`.quiet()).text()) as {files:string[]}
const names=(await Bun.$`git ls-tree -r --name-only ${base} .lint-anything/session`.quiet()).text()
  .trim().split("\n").filter(file=>file.endsWith(".md") && (!consumer||manifest.files.includes(file))).sort()
const historical=async(file:string)=>(await Bun.$`git show ${base+":"+file}`.quiet()).text()
const prior=await Promise.all(names.map(async file=>{
  const id=file.slice(".lint-anything/session/".length,-3)
  return parseRule(id,await historical(file))
}))
const original=new Set(prior.filter(r=>r.criteria).map(r=>r.id))
const added=new Set(rules.filter(r=>r.criteria&&!original.has(r.id)).map(r=>r.id))
for(const id of original) assert(rules.some(r=>r.id===id&&r.criteria),"Missing obligation "+id)

// A later graph can add examples and label more peers. A passing replay
// must not hide a removed example, a changed verdict or a dropped label.
const previousSuites:Suites=new Map(), suites:Suites=new Map()
for(const {id,criteria} of rules) if(criteria){
  const file=".lint-anything/examples/session/"+id+".json"
  const examples=decodeSuite(await Bun.file(file).json())
  verifyTraces(examples)
  if(original.has(id)) {
    const previous=decodeSuite(JSON.parse(await historical(file)))
    previousSuites.set(id,previous)
    for(const row of previous) {
      assert(examples.some(t=>Bun.deepEquals(t.events,row.events) && Bun.deepEquals(t.expect,row.expect) &&
        t.boundary===row.boundary && Object.entries(row.peers??{}).every(([peer,value])=>t.peers?.[peer]===value)),
        "Missing original expectation in "+id+" at "+hash(JSON.stringify(row.events)))
    }
  }
  suites.set(id,examples)
}

async function compare(ask:Ask,model:string) {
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
    [plan,s(q),p("Yes, build that two-pane reader.",q)],
    [plan,s(q),p("Please change the draft before we proceed."),p("Yes.")],
    [p("Hi.")],
    [p("Yes.")],
    [plan,s(q),p("How would the export work?"),p("Yes.")],
    [plan,s("Should I revise the draft instead?"),p("Yes.")]
  ]
  const parts=["feature-delivery","feature-proposal","feature-verification"]
  const wanted=[["feature-proposal","","feature-delivery"],["feature-proposal","","feature-delivery"],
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
      // The original synthetic panels encoded two speakers in one row.
      // Deliver the proposal first and require silence on that added step.
      const turns:Event[]=[], expected:string[]=[]
      for (const [i,event] of events.entries()) {
        if(event.replyTo) {
          turns.push(s(event.replyTo))
          expected.push("")
        }
        turns.push(event)
        expected.push(want[i])
      }
      const rows=await journey(rules,turns)
      // Executable feature requests can also trigger the instruction to
      // complete authorized checks. Keep the proposal free of other guidance.
      const got=rows.map((r,i)=>r.sent.filter(id=>expected[i]==="feature-proposal"
        ? id!=="execute-followup" : parts.includes(id)).join(","))
      if(rows.some(row=>row.block)||!Bun.deepEquals(got,expected)||name.startsWith("silence")&&rows[0]!.sent.length) flows.push(name)
      console.log(panel,name,JSON.stringify(rows.map(r=>r.sent)),rows.some(r=>r.block))
    }
  }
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

  const jobs:{id:string,index:number,events:Event[],expect:readonly string[]}[]=[]
  for(const [id,examples] of suites){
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
      const label=id+" example "+(index+1)
      const outcomes=[]
      for(const graph of [prior,rules]){
        const results=await journey(graph,events)
        const verdicts=results.map(r=>{
          const decision=r.decisions.find(d=>d.id===id)
          return decision?.applicable===undefined ? "unknown" : decision.verdict
        })
        const applicable=results.map(r=>r.decisions.find(d=>d.id===id)?.applicable)
        const disclosed=results.findIndex(r=>r.sent.includes(id))
        outcomes.push({blocks:results.map(r=>r.block),sent:results.map(r=>r.sent),ok:Bun.deepEquals(verdicts,expect),disclosed,verdicts,applicable})
      }
      const item={label,expect,outcomes}
      const deliveries=outcomes.map(o=>o.sent)
      if(!Bun.deepEquals(deliveries[0],deliveries[1]))peers[label]=deliveries
      if(!outcomes[1]!.ok||outcomes[0]!.disclosed!==outcomes[1]!.disclosed)console.log(JSON.stringify(item))
      rows.push(item)
    }
  }
  await Promise.all(Array.from({length:4},worker))
  const lost=rows.filter(r=>r.outcomes[0]!.ok&&!r.outcomes[1]!.ok).map(r=>r.label).sort()
  const gained=rows.filter(r=>!r.outcomes[0]!.ok&&r.outcomes[1]!.ok).map(r=>r.label).sort()
  console.log({base,flows,samples:rows.length,before:rows.filter(r=>r.outcomes[0]!.ok).length,
    after:rows.filter(r=>r.outcomes[1]!.ok).length,lost,gained})
  // Historical replay retains the exact original peer ledger. Current
  // cases may supply new peer labels. Replay below requires every one and
  // the complete list of delivery changes remains available for review.
  console.log("Peer delivery changes",JSON.stringify(peers))
  // Exercise the same warm and partially evicted caches used to verify learned
  // rules, independently of the parallel comparisons above.
  const report=quietReport()
  const ledger=await replay(rules,suites,ask,report,"Contextual").catch(error=>{
    for(const line of report){
      const [,,,expected,observed]=line.split(" | ")
      if(expected!==observed) console.error(line)
    }
    throw error
  })
  assert(suites.has("la-recovery"))
  assert.equal(suites.has("dev-integration"),!consumer)
  const addedCases=[...added].reduce((count,id)=>count+(suites.get(id)?.length??0),0)
  console.log({checkedPrefixes:ledger.size,addedCases})
  for(const {label,outcomes:[a,b]} of rows){
    if(a!.ok){
      assert.equal(a!.disclosed,b!.disclosed,label)
      assert.deepEqual(a!.blocks,b!.blocks,label)
    }
  }
  assert.equal(rows.length+addedCases,[...suites.values()].flat().length)
  assert(rows.every(r=>r.outcomes[1]!.ok))
  assert.deepEqual(flows,[])
  assert.deepEqual(lost,[])
}

// The current suite has extra examples. Measure the original workload
// separately, with independent caches, to distinguish extra traffic from
// more expensive decisions on the same events.
async function measure(graph:Rule[]) {
  const traces:ModelTrace[]=[]
  let calls=0
  const start=performance.now()
  const ledger=await withTrace((kind,data)=>{
    if(kind==="model") traces.push(data as ModelTrace)
  },()=>withModel(async (provider,key)=>{
    const cached=reviewEvidence(provider,!key.includes("+"))
    const count:Ask=Object.assign(async (...args:Parameters<Ask>)=>{
      calls++
      return cached(...args)
    },cached)
    const ask=key.includes("+") ? count : withCompatibility(count,hash(key),new Map())
    return baselineFor(graph,previousSuites,ask)
  },600_000))
  const ms=Math.round(performance.now()-start)
  const requests=traces.flatMap(t=>t.providers.flatMap(p=>p.requests))
  const unknown=[...ledger.values()].reduce((n,row)=>n+[...row.decisions.values()].filter(
    d=>original.has(d.id)&&d.applicable===undefined).length,0)
  console.log({nodes:graph.length,prefixes:ledger.size,unknown,calls,batches:traces.length,ms,
    requests:requests.length,inputTokens:requests.every(r=>r.tokens!==null)?requests.reduce((n,r)=>n+r.tokens!,0):null})
  assert.equal(defects(previousSuites,ledger).size,0)
  return ledger
}

if(Bun.argv.includes("--original")) {
  const before=await measure(prior), after=await measure(rules)
  assert.equal(before.size,after.size)
  const transitions=new Map<string,number>()
  for(const [prefix,row] of before) {
    const next=after.get(prefix)!
    const removed=[...row.sent].filter(id=>!next.sent.has(id))
    const added=[...next.sent].filter(id=>!row.sent.has(id))
    if(removed.length||added.length) console.log(JSON.stringify({prefix:JSON.parse(prefix),added,removed}))
    for(const id of original) {
      const a=row.decisions.get(id)!.applicable, b=next.decisions.get(id)!.applicable
      if(a===b) continue
      const change=(a??"unknown")+" to "+(b??"unknown")
      transitions.set(change,1+(transitions.get(change)??0))
    }
  }
  console.log(Object.fromEntries(transitions))
} else {
  const traces:ModelTrace[]=[]
  await withTrace((kind,data)=>{
    if(kind==="model") traces.push(data as ModelTrace)
  },()=>withModel(async (provider,key)=>{
    const evidence=reviewEvidence(provider,!key.includes("+"))
    await compare(key.includes("+") ? evidence : withCompatibility(evidence,hash(key),new Map()),hash(key))
  },600_000))
  const requests=traces.flatMap(t=>t.providers.flatMap(p=>p.requests))
  console.log({batches:traces.length,requests:requests.length,
    inputTokens:requests.every(r=>r.tokens!==null)?requests.reduce((sum,r)=>sum+r.tokens!,0):null})
}
