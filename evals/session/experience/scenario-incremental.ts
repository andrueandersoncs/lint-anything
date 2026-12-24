// Re-run the three disputed subjects from the 50-request trial. Each
// simulated proposal is delivered before either reply exists in the graph.
import assert from "node:assert/strict"
import { matches } from "../../../session/engine.ts"
import { localQuestion, type Context } from "../../../session/context.ts"
import { questionReplies } from "../../../session/privacy.ts"
import { normalize } from "../../../session/hosts.ts"
import { planSessionRequests } from "../../../src/decision-model.ts"
import type { Ask } from "../../../session/model.ts"
import type { Rule } from "../../../session/types.ts"
import { model, url } from "../incremental-plan.ts"
import { assent, prompt, subjects } from "./scenario-harness.ts"
import { offers } from "./scenario-expanded.ts"

const parents:Rule[] = subjects.map((match,i)=>({id:"topic-"+i,match,context:{on:"question"},body:""}))
const child:Rule = {id:"accept",parents:parents.map(p=>p.id),match:assent,body:"",context:{on:"prompt"}}
const rules=[...parents,child]
const live=Bun.argv.includes("--live"), dump=Bun.argv.includes("--requests")
const file=import.meta.dir+"/scenario-incremental.json"
const records:Record<string,number[]> = await Bun.file(file).exists()?await Bun.file(file).json():{}
if (live) {
  assert(!dump)
  await import("../../../dev/model.ts")
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert(process.env.LINT_ANYTHING_API_KEY)
}
const seen=new Set<string>()
let sent=0
// Record exactly the request supplied by the matcher, without rewriting it.
function provider(level:Rule[], current:{kind:string,text:string}): Ask {
  return async (state,questions)=>{
    assert.deepEqual(questions,level.map(localQuestion))
    const plan=planSessionRequests(state,questions,{model,format:"gemini"})
    assert.equal(plan.requests.length,1)
    assert.equal(plan.oversized.length,0)
    const {body,questions:items}=plan.requests[0]!
    const input=current.kind==="stop" ? {hook_event_name:"Stop",last_assistant_message:current.text}
      : {hook_event_name:"UserPromptSubmit",prompt:current.text}
    assert.deepEqual(JSON.parse(body),{model,input:JSON.stringify(input),questions:Object.fromEntries(
      level.map((r,i)=>[items[i]!.id,{type:"noul",instructions:"Does the input imply the following scenario: "+r.match+"?"}]))})
    const key=Bun.SHA256.hash(body,"hex")
    if(dump && !seen.has(key)) console.log(body)
    seen.add(key)
    assert(seen.size<=10)
    if (!records[key] && live) {
      assert(Object.keys(records).length<10)
      sent++
      const res=await fetch(url,{method:"POST",body,headers:{"content-type":"application/json",
        "x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},redirect:"error",signal:AbortSignal.timeout(15000)})
      assert(res.ok,"HTTP "+res.status)
      const reply=await res.json() as {answers:Record<string,{noul:number}>}
      const scores=items.map(({id})=>reply.answers[id]!.noul)
      assert(scores.every(x=>Number.isFinite(x)&&x>=0&&x<=1))
      records[key]=scores
      await Bun.write(file,JSON.stringify(records,null,2)+"\n")
    }
    const scores=records[key]
    assert(scores && scores.length===level.length && scores.every(x=>Number.isFinite(x)&&x>=0&&x<=1),"Missing recorded request")
    if(!dump) console.log(current,scores)
    return scores
  }
}

let correct=0,asked=0,acceptanceCorrect=0
const contrast:Record<string,unknown>[]=[]
// Indices are zero-based in the original pre-labelled fixture. The final
// two replies are identical words on different paths.
for (const indices of [[14,15],[16,17],[18,19],[0]]) {
  const cases=indices.map(i=>offers[i]!)
  const [source,work,results]=cases[0]!
  // Build the synthetic Stop fixture here, never from a live prompt.
  const fixture=normalize(prompt(source),"codex")!.event!
  const text=questionReplies(source)?.[0]?.question ?? fixture.annotations![0]!.assistantSelection
  const stop={hook_event_name:"Stop",session_id:"PRIVATE_session",last_assistant_message:text}
  const event=normalize(stop,"codex")!.event!
  if(results) contrast.push(stop)
  const context:Context={model,live:true}
  const topics=await matches(rules,[event],provider(parents,{kind:"stop",text}),{context})
  assert(context.next)
  const subjectOK=topics.get(parents[0]!.id)===work && topics.get(parents[1]!.id)===results
  const replies=cases.map(([source,,,expected])=>({raw:prompt(source),expected}))
  if(indices[0]===14) replies.push({raw:prompt("go for it"),expected:true})
  for(const {raw,expected} of replies) {
    const reply=normalize(raw,"codex")!.event!
    const scores=provider([child],{kind:"prompt",text:reply.text!})
    const before=asked
    const actual=await matches(rules,[event,reply],async(s,qs)=>{asked++;return scores(s,qs)},
      {context:{model,live:true,previous:structuredClone(context.next)}})
    if(asked>before && actual.get(child.id)===expected) {
      acceptanceCorrect++
      if(subjectOK) correct++
    }
  }
}
// Separate subject-only condition. Change just the second scenario on the
// three interpretation offers. These probes cannot unlock reply checks.
const variant=[parents[0]!,{...parents[1]!,match:"The agent offers to analyze results"}]
for (const stop of contrast) {
  const event=normalize(stop,"codex")!.event!
  await matches(variant,[event],provider(variant,{kind:"stop",text:event.text!}),{context:{model,live:true}})
}
assert.equal(seen.size,Object.keys(records).length)
if(!dump) console.log({sent,unique:seen.size,asked,acceptanceCorrect,correct,total:8})
if(Bun.argv.includes("--strict")) assert.equal(correct,8)
