// Run with Bun from the project root. All responses are scripted, never sent.
import assert from "node:assert/strict"
import { planSessionRequests, type Question } from "../../../src/decision-model.ts"
import { fileView, reviewFiles } from "../../../learning/detect.ts"
import { checkFeedbackScope, overlap } from "../../../learning/maintenance.ts"
import { answered, check, checks, route } from "../../../session/detector.ts"
import { discover, recognize, type Lead } from "../../../session/learning.ts"
import { assessPrinciples, overlaps } from "../../../session/discovery.ts"
import { relationship } from "../../../session/relationships.ts"
import { standingPractice, verifyObservation } from "../../../session/live-practices.ts"
import { verifyRecovery } from "../../../session/recovery.ts"
import { allowField, nominate, vetoTurn } from "../../../session/refinements.ts"
import { book } from "../../../session/instructions.ts"
import { localInput, scenarioQuestion } from "../../../session/scenario.ts"
import type { Event } from "../../../session/types.ts"
import type { Ask } from "../../../session/model.ts"

const model = {format:"gemini",model:"gemini-decision-2"} as const
const bodies = new Set<string>()
function inspect(state:string, items:readonly Question[]) {
  assert.doesNotThrow(()=>JSON.parse(state))
  const plan=planSessionRequests(state,items,model)
  assert.equal(plan.oversized.length,0)
  assert.equal(plan.requests.length,1)
  const {body,questions}=plan.requests[0]!
  const wire=JSON.parse(body)
  assert.equal(wire.input,state)
  assert.deepEqual(wire.questions,Object.fromEntries(items.map(({instructions},i)=>{
    assert.match(instructions,/^Does the input imply the following scenario: [^?]+\?$/)
    return [questions[i]!.id,{type:"noul",instructions}]
  })))
  assert(!body.includes("PRIVATE_"),body)
  bodies.add(body)
  return body
}
const graphSource=await Bun.file("session/learning-rules.md").text()
const names=[...graphSource.matchAll(/^## ([a-z-]+)$/gm)].map(m=>m[1]!)
const inventory=names.flatMap(name=>[...checks(name).keys()].map(id=>check(name,id,0)))
for(const question of [...inventory,...book.questions.values()]) inspect("{}",[question])
assert(!graphSource.includes("yes:")&&!graphSource.includes("no:"))
const item=(name:string,id:string,i?:number)=>check(name,id,i).instructions
function scripted(values:Record<string,number>, records:string[]=[]):Ask {
  return async (state,questions)=>{
    records.push(inspect(state,questions))
    return questions.map(q=>values[q.instructions]??.01)
  }
}

// The same latest event must produce the same bytes despite an unrelated
// history or a quoted assistant passage. Confirm the actual host fields.
const human="Always include the exit code when reporting test results."
const event:Event={kind:"prompt",text:human}
const field={kind:"request",text:human} as const
const prior:Event[]=[{kind:"prompt",text:"PRIVATE_old"},{kind:"stop",text:"PRIVATE_reply"}]
for(const host of ["codex","claude","antigravity"] as const){
  const noPrior:string[]=[], withPrior:string[]=[]
  const first=await discover([event],scripted({},noPrior),undefined,undefined,host)
  const second=await discover([...prior,{...event,annotations:[{assistantSelection:"PRIVATE_selection"}]}],
    scripted({},withPrior),undefined,undefined,host)
  assert(first?.observe&&second?.observe)
  assert.deepEqual(noPrior,withPrior)
  assert.equal(JSON.parse(noPrior[0]!).input,localInput(event,host))
}
const practice="Report the exit code."
const when="Reporting test results."
const subject={id:"PRIVATE_name",principle:practice,match:when,active:true}
const feedback={[item("feedback","feedback")]:.99,[item("feedback","standing")]:.99}
assert.equal((await recognize([event],[],scripted(feedback)))?.action,"direct")
assert.equal((await recognize([event],[],scripted({...feedback,[item("feedback","standing")]:.01})))?.action,"candidate")
for(const limit of [.5,.99]){
  for (const id of checks("permission").keys()){
    const veto={[item("permission",id)]:limit}
    assert.equal(await discover([event],scripted({...feedback,...veto})),undefined)
  }
  const blocked=await discover([event],scripted({...feedback,[item("discovery","restriction")]:limit}))
  assert(!blocked?.observe)
  assert.equal((await blocked?.practice("fixture",[]))?.guidance,undefined)
  assert.equal(await standingPractice(field,practice,when,scripted({
    [item("persistence","durable")]:.99,[item("persistence","limited")]:limit
  })),false)
}
assert(await standingPractice(field,practice,when,scripted({[item("persistence","durable")]:.99})))
const lead:Lead={session:"PRIVATE_s",incident:"PRIVATE_i",origin:"live",action:"candidate",text:human,prior,principle:practice,when}
await verifyObservation(lead,scripted({[item("observation","requested")]:.99}))
for(const id of ["extra","overbroad"]) await assert.rejects(verifyObservation(lead,scripted({
  [item("observation","requested")]:.99,[item("observation",id)]:.5
})),/does not support/)
for(const [id,relation] of [["support","support"],["conflict","conflict"],["exception","exception"]] as const){
  const result=await assessPrinciples([...prior,event],[subject],scripted({[item("support",id)]:.99}))
  assert.equal(result.get(subject.id),relation)
}
const method=item("practice-relationship","method")
for(const [id,result] of [["changes","refinement"],["expands","expansion"],["withdrawn","withhold"]] as const){
  const q=item("practice-relationship",id)
  assert.equal(await relationship(human,subject,scripted({[method]:.99,[q]:.99})),result)
  if(id!=="withdrawn")
    assert.equal(await relationship(human,subject,scripted({[method]:.99,[q]:.5,[item("practice-clarify",id)]:.99})),result)
}
// A saved score for one field must not move to another after sorting.
const pair=[check("field","method",1),check("field","withdrawn",1)]
for(const reverse of [true,false]){
  const scored=answered(reverse?pair.toReversed():pair,reverse?[.01,.99]:[.99,.01])
  const routed=await route("field",scored,{turn:"{}"},["ordinary"],1)
  assert(routed.has("invite"))
}

// The request, the observation, the method and the labels play different
// roles. Peer identifiers and raw call IDs never identify these operands.
const recovery:Lead={...lead,operations:[false,true].flatMap((success,i):Event[]=>{
  const op={tool:"Bash",text:"bun test",call:"PRIVATE_op"+i}
  return [{...op,kind:"request"},{...op,kind:"result",success}]
})}
const examples=(["pass","violation"] as const).map(expect=>({
  events:[event] as const,expect:[expect] as const,peers:{PRIVATE_peer:true}
}))
const evidence=Object.fromEntries(["contrast","method","examples"].map(id=>[item("recovery-evidence",id),.99]))
const exercise=(values:Record<string,number>,log:string[])=>verifyRecovery(recovery,"The second test run passed.",practice,when,examples,scripted(values,log))
const success:string[]=[]
await exercise(evidence,success)
assert.equal(success.length,4)
for(const id of ["contrast","method","overreach","examples"]){
  const trace:string[]=[]
  await assert.rejects(exercise({...evidence,[item("recovery-evidence",id)]:.5},trace),/does not substantiate/)
  assert.equal(trace.length,id==="contrast"?1:id==="examples"?4:3)
}

// No parameter-specific exception. An actual objection and a neutral
// question about exactly the same code take different paths.
const files={prompt:"Why does this flag switch between unrelated operations?",recent:"PRIVATE_previous",policies:{PRIVATE_policy:"PRIVATE_policy"},candidates:{}}
assert.equal((await reviewFiles(fileView(files),scripted({[item("file-review","implicit")]:.99}))).action,"candidate")
assert.equal((await reviewFiles(fileView(files),scripted({[item("file-review","neutral")]:.99}))).action,"skip")
const renamed:string[][]=[]
for(const [first,last] of [["PRIVATE_a","PRIVATE_z"],["PRIVATE_z","PRIVATE_a"]] as const){
  const log:string[]=[]
  const candidates={[first]:"Add a title.",[last]:"Preserve indentation."}
  const decision=await reviewFiles(fileView({...files,candidates}),scripted({[item("file-evidence","pending",0)]:.99},log))
  assert.equal(decision.candidate,first)
  const tied=await reviewFiles(fileView({...files,candidates}),scripted({
    [item("file-evidence","pending",0)]:.99,[item("file-evidence","pending",1)]:.99
  },log))
  assert.equal(tied.candidate,undefined)
  assert.equal(tied.action,"skip")
  const subjects=Object.keys(candidates).sort().map(id=>({id,principle:candidates[id]!}))
  assert.deepEqual(await overlaps(practice,subjects,scripted({[item("file-evidence","overlap",0)]:.99},log)),[first])
  await overlap(Object.fromEntries(Object.keys(candidates).sort().map(id=>[id+".md",candidates[id]!])),async (state,questions)=>{
    log.push(inspect(state,questions))
    return questions.map(()=>.01)
  })
  renamed.push(log)
}
assert.deepEqual(renamed[0],renamed[1])
await checkFeedbackScope(practice,[human],practice,scripted({[scenarioQuestion("The draft enforces the behavior established by the feedback").instructions]:.99}))
await assert.rejects(checkFeedbackScope(practice,[human],practice,scripted({})),/does not support/)
await allowField(field,scripted({}))
await nominate([field],scripted({}))
await vetoTurn([field],scripted({}))
if(Bun.argv.includes("--requests")) for(const body of bodies) console.log(body)
else console.log({graphs:names.length,conditions:inventory.length,guide:book.questions.size,distinctDryRuns:bodies.size})
