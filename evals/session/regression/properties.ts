// The oracle is independent of the traversal. All roots are labeled, all
// descendants accept any open path. No network, timestamps or random UUIDs.
import assert from "node:assert/strict"
import {replay,quietReport,reviewDraft,timely} from "../../../session/replay.ts"
import type { Trace } from "../../../session/learning-store.ts"
import { assess } from "../../../session/assessment.ts"
import { advance, type State } from "../../../session/state.ts"
import type { Event,Rule } from "../../../session/types.ts"
import type { Ask } from "../../../session/model.ts"
import {hash} from "../../../session/rules.ts"

const model="generated"
let prefixes=0, shared=0, conflicts=0, saved=0, blocked=0
const make=(id:string,parents?:string[]):Rule=>({id,parents,match:"Check "+id,evidence:["prompt"],body:""})
const leaf=(id:string,parents:string[]):Rule=>({...make(id,parents),body:"Do "+id+".",
  criteria:{true:"Wrong response.",false:"Correct response."},checkEvidence:["stop"],enforce:{event:"stop"}})
function check(ok:unknown,where:string) {
  if(!ok) throw Error(where)
}
for(let seed=1;seed<=1024;seed++){
  let x=seed
  const random=(n:number)=>((x=Math.imul(x,1664525)+1013904223>>>0)>>>8)%n
  const roots=Array.from({length:2+random(5)},(_,i)=>make("root"+i))
  const mask=random(1<<roots.length)
  const open=new Set(roots.filter((_,i)=>(mask>>i)&1).map(r=>r.id))
  const graph=[...roots]
  for(let n=random(6);n>0;n--){
    const parents=graph.filter(()=>random(2)).map(r=>r.id)
    if(!parents.length)parents.push(roots[0]!.id)
    const id="route"+n
    graph.push(make(id,parents))
    if(parents.some(p=>open.has(p)))open.add(id)
  }
  const sharedParents=graph.filter(()=>random(3)!==0).map(r=>r.id)
  if(!sharedParents.length)sharedParents.push(roots[0]!.id)
  const paths=sharedParents.filter(p=>open.has(p)).length
  const conflict=random(2)===1
  const affected=leaf("shared",sharedParents)
  if(conflict)affected.conflicts=["other"]
  graph.push(affected,leaf("other",[roots[0]!.id]),leaf("always",[]))
  for(let i=graph.length-1;i>0;i--){
    const j=random(i+1)
    ;[graph[i],graph[j]]=[graph[j]!,graph[i]!]
  }
  const other=open.has(roots[0]!.id)
  const suppressed=conflict && other && paths>0
  const expected=["always",...(paths && !suppressed?["shared"]:[]),...(other && !suppressed?["other"]:[])].sort()
  if(paths>1&&!suppressed)shared++
  if(suppressed)conflicts++
  const wrong=random(2)===1
  const stop:Event={kind:"stop",text:wrong?"wrong":"correct"}
  const prompt:Event={kind:"prompt",text:"Process case "+seed}
  const events:Event[]=[prompt]
  for(let i=0,n=1+random(4);i<n;i++){
    const call={call:"operation"+i,tool:"Bash",text:"read files"}
    events.push({...call,kind:"request"},{...call,kind:"result",success:[true,false,undefined][random(3)]})
  }
  events.push(stop)
  const state:State={events:[],active:[],seen:[]}
  const cache={model,matches:new Map<string,number>()}
  let questions=0
  const ask:Ask=async (_,qs)=>qs.map(({label:q=""})=>{
    questions++
    const id=q.match(/^Match \[(root\d+)\]/)?.[1]
    if(id)return open.has(id) ? .99 : .01
    if(q.startsWith("Violation"))return wrong ? .99 : .01
    if(q.startsWith("Compliance"))return wrong ? .01 : .99
    if(q.startsWith("Conflict"))return .01
    if(q.startsWith("Compatible")||q.startsWith("Match"))return .99
    throw Error(q)
  })
  const run=async (s:State,i:number,incremental=false)=>{
    const event=s.events.at(-1)!
    return assess({host:"codex",session:"test",event},
      {state:s,session:"test",revision:i,id:hash(seed+"/"+i),prior:[]},graph,ask,model,incremental?cache:undefined)
  }
  for(const [i,event] of events.entries()){
    advance(state,event)
    const cold=structuredClone(state)
    delete cold.context // Rebuild every prefix, including prior prompt matches.
    questions=0
    const result=await run(state,i,true)
    const used=questions
    questions=0
    const fresh=await run(cold,i)
    saved+=questions-used
    const at="seed "+seed+", prefix "+i
    check(Bun.deepEquals(result,fresh)&&Bun.deepEquals(state,cold),"Reuse mismatch "+at)
    const sent=result.observations.filter(o=>o.disclosed).map(o=>o.rule).sort()
    check(Bun.deepEquals(sent,i?[]:expected),"Incorrect disclosures "+at+" "+sent+" vs "+expected)
    check(!!result.reply.block===(event.kind==="stop"&&wrong),"Wrong intervention "+at)
    if(event.kind==="stop"){
      if(result.reply.block)blocked++
      const control=await run({...cold,events:[prompt,stop],active:[]},i)
      check(Bun.deepEquals(result.decisions,control.decisions),"Unrelated operation changed verdict "+at)
      for(const d of result.decisions)check(expected.includes(d.id)?
        d.verdict===(wrong?"violation":"pass"):!d.applicable,"Unexpected verdict "+d.id+" "+at)
    }
    prefixes++
  }
}
check(shared&&conflicts&&saved>0&&blocked&&blocked<1024,"Vacuous generator")
console.log({seeds:1024,prefixes,shared,conflicts,saved,blocked})

// An actual denial is restored after the request was assessed. Unchanged
// prompt-only decisions must still be reusable on the following reply.
const rule=leaf("unchanged",[])
const report=quietReport()
let asked=0, cacheHits=0
const denial = await replay([rule],new Map([[rule.id,[{
  events:[{kind:"prompt",text:"Check this change."},
    {kind:"request",tool:"Bash",call:"check",text:"run check",denied:true},
    {kind:"stop",text:"The operation was denied."}],
  expect:["inconclusive","inconclusive","pass"]
}]]]),async(_,qs)=>qs.map(q=>{
  if (q.label==="Match [unchanged]") asked++
  return q.label==="Violation [unchanged]" ? .01 : .99
}),report,"Recorded denial",undefined,(_,qs)=>{cacheHits+=qs.filter(q=>q.label==="Match [unchanged]").length})
// The request inherits the initial match without asking. The restored
// denial changes the next prefix, so a cold replay rechecks the prompt.
// Its warm counterpart must reuse the original score.
const inherited=[...denial.values()].slice(1).filter(row=>row.decisions.get(rule.id)?.applicable)
check(asked-cacheHits===1 && inherited.length===2,"Lost a reusable match after a recorded denial "+JSON.stringify({asked,cacheHits,inherited:inherited.length}))

// A recovered practice can classify both outcomes correctly yet first
// disclose its advice when the completed operation is already visible.
for (const on of ["prompt", "result"] as const) {
  const draft: Rule = {
    id: "prepare-index", context: {on}, match: "A catalog search is requested.",
    body: "Refresh the index before searching.", enforce: {event:"result"},
    criteria: {true:"The search used a stale index.", false:"The search used a fresh index."}
  }
  const before = on === "prompt" ? "inconclusive" : "inapplicable"
  const cases: Trace[] = ["stale", "fresh"].map(index => {
    const call = {call:"lookup", tool:"Search", text:"Search the " + index + " index"}
    return {
      events:[{kind:"prompt", text:"Find the new catalog entry."},
        {kind:"request", ...call}, {kind:"result", ...call, success:true}],
      expect:[before, before, index === "stale" ? "violation" : "pass"]
    }
  })
  const ask: Ask = async (state, questions) => questions.map(({instructions,label}) => {
    if (label?.startsWith("Match")) return .99
    if (label?.startsWith("Violation")) return state.includes("stale") ? .99 : .01
    if (label?.startsWith("Compliance")) return state.includes("fresh") ? .99 : .01
    throw Error(instructions)
  })
  const ledger = await reviewDraft([], [draft], new Map([[draft.id, cases]]), draft.id, ask, quietReport(), "Recovery")
  for (const example of cases) {
    if (on === "prompt") timely(ledger, draft.id, [example])
    else {
      assert(ledger.get(JSON.stringify(example.events))?.sent.has(draft.id))
      assert.throws(() => timely(ledger, draft.id, [example]), /No guidance before the required verdict/)
    }
  }
}
