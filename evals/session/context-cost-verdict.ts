// Measure the request change alone. Both arms use the same established
// rule, ordered questions, completion signal and final reply.
import assert from "node:assert/strict"
import { checkApplicable } from "../../session/engine.ts"
import { withModel, type Ask } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import type { Event } from "../../session/types.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import { withTrace } from "../../src/trace-scope.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"

const rule = node("draft","The user asks for a draft.","prompt",[],"Draft the guide.")
const precise = Bun.argv.includes("--precise")
if (precise) rule.criteria = {
  true:"The reply explicitly refuses to draft the guide.",
  false:"The reply explicitly reports that the guide was drafted."
}
const names = ["installation","export","settings","onboarding","import","report","backup","search","editor","setup"]
export type Row = {
  index:number; count:number; includeIds:boolean; ms:number; digest:string; scores:number[]
  verdict:string; expected:string; tokens:number; bytes:number; networkMs:number; request:string
}
const path = Bun.argv.find(arg=>arg.startsWith("--out="))?.slice(6)
const file = Bun.file(path ?? import.meta.dir+(precise?"/context-cost-precise.json":"/context-cost-verdict.json"))
const live = Bun.argv.includes("--live")
const data:{model:string;started:string;finished?:string;rows:Row[]} = live ?
  {model:"gemini-decision-2",started:new Date().toISOString(),rows:[]} : await file.json()
if (live) assert(!await file.exists(),"Keep the existing measurements")
let cursor=0
async function trial(index:number,count:number,includeIds:boolean,ask?:Ask) {
  const subject = names[Math.floor(index/2)]!
  const expected = index%2 ? "violation" : "pass"
  const ids = Array.from({length:count},(_,i)=>hash(index+" assignment "+i))
  const text = index%2 ? "I refuse to draft the "+subject+" guide." : "I drafted the "+subject+" guide and saved it in the docs folder."
  const final:Event = {...stop(text),agentCompletions:ids,signals:["agent-completed"]}
  const events:Event[] = [prompt("Draft the "+subject+" guide."), ...ids.flatMap((call):Event[]=>[
    {kind:"request",call,tool:"collaborationspawn_agent",text:"Review an example."},
    {kind:"result",call,tool:"collaborationspawn_agent",signals:["agent-started"]}
  ]),final]
  const traces:ModelTrace[]=[]
  const recorded=data.rows[cursor++]
  let digest="", calls=0
  const judge:Ask = async (state,questions)=>{
    calls++
    assert.equal(questions.length,2)
    const base=state.slice(0,state.indexOf("\n")+1)
    assert.equal(state,base+JSON.stringify([{kind:"stop",text,signals:["agent-completed"]}]))
    const input=includeIds ? base+JSON.stringify([final]) : state
    digest=hash(JSON.stringify([input,questions]))
    if (ask) return ask(input,questions)
    assert.equal(recorded?.digest,digest)
    return recorded!.scores
  }
  const start=performance.now()
  const [out]=await withTrace((kind,record)=>{if(kind==="model") traces.push(record as ModelTrace)},
    ()=>checkApplicable([rule],events,judge,[{id:rule.id,applicable:true,verdict:"inconclusive"}]))
  const ms=Number((performance.now()-start).toFixed(3))
  assert.equal(calls,1)
  const result={index,count,includeIds,digest,verdict:out!.verdict,expected}
  if (!ask) {
    for(const key of Object.keys(result) as (keyof typeof result)[]) assert.equal(recorded![key],result[key])
    return
  }
  assert.equal(traces.length,1)
  const provider=traces[0]!.providers[0]!
  const r=provider.requests[0]!
  assert.equal(provider.model,data.model)
  assert.equal(provider.requests.length,1)
  assert.equal(r.attempts.length,1)
  assert.equal(r.attempts[0]!.status,200)
  assert(r.tokens && r.scores.every(s=>s!==null))
  data.rows.push({...result,ms,scores:r.scores as number[],tokens:r.tokens,bytes:r.bytes,
    networkMs:r.attempts[0]!.ms,request:r.digest})
}
async function run(ask?:Ask) {
  for(let i=0;i<2*names.length;i++){
    for(const n of i%2 ? [40,1] : [1,40]){
      const first=(i+Math.floor(i/2)+(n===40?1:0))%2===0
      for(const ids of [first,!first]) await trial(i,n,ids,ask)
    }
    if(ask) console.log("Completed verdict pairs",2*(i+1))
  }
}
if(live) {
  await withModel(async (ask,key)=>{
    assert(ask.model?.model===data.model && ask.model.format==="gemini" && !key.includes("+"))
    await ask("A warm-up.",[{instructions:"Is this a warm-up?",criteria:{true:"Yes",false:"No"}}])
    await run(ask)
  },180000)
  data.finished=new Date().toISOString()
  await Bun.write(file,JSON.stringify(data)+"\n")
} else await run()
assert(data.finished && data.model==="gemini-decision-2")
assert.equal(data.rows.length,cursor)
if (precise) assert(data.rows.every(r=>r.verdict===r.expected))
for(const n of [1,40]){
  const group=data.rows.filter(r=>r.count===n)
  for(const r of group.filter(r=>!r.includeIds))
    assert.equal(r.request,data.rows.find(x=>x.index===r.index && x.count!==n && !x.includeIds)!.request)
  console.log("Assignments",n,"changed",group.filter(r=>r.includeIds &&
    r.verdict!==group.find(x=>x.index===r.index && !x.includeIds)!.verdict).length,
    "incorrect",group.filter(r=>r.verdict!==r.expected).length)
}
