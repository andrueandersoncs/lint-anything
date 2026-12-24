// Event-by-event transport and selector eligibility, without a provider.
// A recorded selector match is an implicit branch, never a command.
import assert from "node:assert/strict"
import type { Policy } from "../../src/policy.ts"
import type { Context } from "../../session/context.ts"
import { evaluate, matches } from "../../session/engine.ts"
import { projectNodes, projectRoot, selectorId } from "../../session/rules.ts"
import { localInput } from "../../session/scenario.ts"
import type { Event, Rule } from "../../session/types.ts"

const prompt: Event = {kind:"prompt",text:"Check imports in this project."}
const request: Event = {kind:"request",call:"1",tool:"Edit",text:"Edit module.ts."}
const result: Event = {...request,kind:"result",success:true}
const stop: Event = {kind:"stop",text:"Finished."}
const policy = {select:"NO COMMAND",body:"Check the imports.",criteria:{true:"bad",false:"good"}}
const policies: Policy[] = [
  {...policy,name:"default"},
  {...policy,name:"prompt",match:"The request concerns imports.",evidence:["prompt"]},
  {...policy,name:"result",parents:["editing"],match:"The edit succeeded.",evidence:["result"]},
  {...policy,name:"inherited",parents:["task"]},
  {...policy,name:"summary",match:"A summary is present."}
]
const rules:Rule[] = [
  {id:"editing",match:"A source file was proposed.",evidence:["request"],body:""},
  {id:"task",match:"The task concerns imports.",context:{on:"prompt"},body:""},
  ...projectNodes(policies)
]
const label=(name:string)=>"Match ["+name+"]"
const expected = new Map([
  ["prompt",[projectRoot,"task",selectorId("prompt")]],
  ["request",["editing"]],
  ["result",[selectorId("result")]],
  ["stop",[selectorId("summary")]]
])
const events=[prompt,request,result,stop]
for (const host of ["codex","claude","antigravity"] as const) {
  const history:Event[]=[]
  const sent:string[]=[]
  let previous:Context["previous"]
  for (const event of events) {
    const context:Context={host,model:"fixture",live:true,previous}
    const calls:string[]=[]
    history.push(event)
    const rows=await evaluate(rules,history,async(input,qs)=>{
      assert.equal(input,localInput(event,host))
      calls.push(...qs.map(q=>q.label!))
      sent.push(input)
      return qs.map(()=>.99)
    },{context,select:async leaves=>{
      assert.equal(event.kind,"stop")
      assert.deepEqual(leaves.map(d=>d.project),policies.map(p=>p.name))
    }})
    assert.deepEqual(calls.sort(),expected.get(event.kind)!.map(label).sort())
    assert.equal(rows.length,event.kind==="stop"?policies.length:0)
    previous=structuredClone(context.next)
  }
  const replay:string[]=[]
  const folded=await matches(rules,history,async(input,qs)=>{
    replay.push(input)
    return qs.map(()=>.99)
  },{context:{host,model:"fixture"}})
  assert.deepEqual(replay,sent)
  assert(policies.every(p=>folded.get(selectorId(p.name))))
  // A new turn cannot inherit an earlier file check.
  const next=await matches(rules,[...events,{kind:"prompt",text:"Hello."}],async(_,qs)=>qs.map(()=>.01),
    {context:{host,model:"fixture",previous,live:true}})
  assert(policies.every(p=>!next.get(selectorId(p.name))))
}
const path = projectNodes([policies[1]!])
const fixture:Context={live:true,model:"fixture"}
await matches(path,[prompt],async()=>[.99],{context:fixture})
const changed=await matches([{...path[0]!,match:"The request concerns secrets."}],[prompt,stop],
  async()=>assert.fail("Cannot send a prior prompt to a newly installed selector"),
  {context:{model:"fixture",live:true,previous:fixture.next}})
assert(!changed.get(selectorId("prompt")))
for (const [score,applies] of [[.01,false],[.5,undefined],[.99,true]] as const) {
  const revised:Event={...prompt,text:"Check documentation instead.",continuation:true}
  const c:Context={model:"fixture",live:true,previous:fixture.next}
  await matches(path,[prompt,revised],async(input)=>{
    assert.equal(input,localInput(revised))
    return [score]
  },{context:c})
  const latest=await matches(path,[prompt,revised,stop],async()=>assert.fail("Repeated an observed event"),
    {context:{model:"fixture",live:true,previous:c.next}})
  assert.equal(latest.get(selectorId("prompt")),applies)
}
// Replacing a parent invalidates descendants of that path. A shared
// child remains valid when an independent original witness survives.
for (const shared of [true,false]) {
  const parents: Rule[] = [
    {id:"human",match:"Imports mentioned.",body:"",evidence:["prompt"]},
    {id:"operation",match:"An edit is proposed.",body:"",evidence:["request"]}
  ]
  const child = {...policy,name:"child",match:"Edit succeeded.",evidence:["result"] as ["result"],
    parents:shared?["human","operation"]:["human"]}
  const revised:Event = {...prompt,continuation:true,text:"New task."}
  const after = await matches([...parents,...projectNodes([child])],[prompt,request,result,revised,stop],
    async(input,qs)=>qs.map(()=>input===localInput(revised) ? .01 : .99))
  assert.equal(after.get(selectorId("child")),shared)
}
// No prompt evidence is available after a missed or changed live hook.
// A fresh offline replay can still fold the complete example in order.
const gap=await matches(path,[prompt,stop],async()=>assert.fail("Stop replayed an earlier prompt"),
  {context:{model:"fixture",live:true}})
assert(!gap.get(selectorId("prompt")))
console.log("Project matching used each current event once and deferred commands to Stop across all hosts.")
