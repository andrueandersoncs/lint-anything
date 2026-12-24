// Run after bun run build and bun pm pack. The packaged review helper and
// prompt hook share a loopback provider. These scores test routing only.
import assert from "node:assert/strict"
import { check } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { pkg, project } from "./hosts-project.ts"

const q = (graph:string,id:string,index?:number)=>check(graph,id,index).instructions
const scenarios = {
  turn:["The user specifies a layout.","Only a page limit remains."],
  field:["The change concerns decoration.","An illustration is removed."],
  recovery:["The assistant reports results.","Each result must identify its source."]
} as const
type Slot = keyof typeof scenarios
const test = (slot:Slot, depth:0|1)=>scenarioQuestion(scenarios[slot][depth]).instructions
const evidence = (human:string | string[])=>JSON.stringify({human})

for (const host of ["codex","claude","antigravity"] as const) {
  const calls:{input:string, question:string}[]=[]
  const scores=new Map<string,number>()
  const positives=new Map<string,Set<string>>()
  const p=await project(host,undefined,async (input,questions)=>questions.map(({instructions})=>{
    calls.push({input,question:instructions})
    return positives.get(instructions)?.has(input) ? .99 : scores.get(instructions) ?? .01
  }),Bun.argv[2])
  const script=(name:string,...args:string[])=>[process.execPath,"--no-env-file",pkg+"/dist/scripts/"+name+".js",...args]
  const review=async (input:object)=>JSON.parse(await p.run(script("review-session"),input))
  const observed=(question:string)=>calls.filter(c=>c.question===question).map(c=>c.input)

  // Train through the installed interface. The same human words must
  // yield byte-identical model input when the adapter sees a real prompt.
  type Contrast = [string,string]
  async function install(id:Slot,examples:Contrast,holdout:Contrast,confirmation:Contrast) {
    const [root,child]=scenarios[id]
    const terminal=id==="recovery"?"invite":"suppress"
    const input=(text:string)=>evidence(id==="turn"?[text]:text)
    const allowed=new Set([examples,holdout,confirmation].map(([text])=>input(text)))
    positives.set(test(id,0),allowed)
    positives.set(test(id,1),allowed)
    const pair=(messages:Contrast)=>messages.map((text,i)=>({
      human:id==="turn"?JSON.stringify([text]):text,[terminal]:i===0
    }))
    const common={id,previous:null}
    const view=id==="recovery"?{}:{input:"human"}
    const request={...common,action:"refine-learning",correction:child,
      candidates:[[{id:"subject",match:root,...view},{id:terminal,parents:["subject"],match:child,...view}]],
      examples:pair(examples),holdout:pair(holdout)}
    // Only the negative examples have an uncertain root. Skipping a child
    // in that case does not establish the negative label needed to stage.
    scores.set(test(id,0),.5)
    await assert.rejects(review(request),/No candidate passed/)
    assert.deepEqual(observed(test(id,1)),[input(examples[0])])
    calls.length=0
    scores.delete(test(id,0))
    const draft=await review(request)
    assert(draft.staged)
    assert.deepEqual(observed(test(id,1)),[input(examples[0]),input(holdout[0])])
    const active=await review({...common,action:"verify-learning",version:draft.version,
      holdout:pair(confirmation)})
    assert(!active.staged)
    positives.clear()
  }

  async function submit(name:string,prompt:string) {
    calls.length=0
    return p.run(script("prompt",host),host==="antigravity"
      ? {conversationId:name,hookEventName:"PreInvocation",lastUserInput:prompt,invocationNum:0,initialNumSteps:0}
      : {session_id:name,turn_id:"a",hook_event_name:"UserPromptSubmit",prompt})
  }
  const quiet=host==="antigravity"?"{}":""
  const layout="Keep this brief to one page."
  const source="Cite the original source beside each finding."
  const decoration="Remove the drawing from this flyer."
  const task="Finish the report."
  const mixed=(comment:string)=>"<response-annotations>"+JSON.stringify([
    {text:"Draft a banner?",annotation:comment}
  ])+"</response-annotations>\n## My request:\n"+task
  try {
    await install("turn",[layout,source],
      ["Fit the handout on one sheet.","Verify the references before publication."],
      ["Allow two pages for the menu.","Identify the source of every price."])
    // The first pass is uncertain about the method. Scope and permission
    // precede a possible quotation request on every adapter.
    scores.set(q("discovery","practice"),.51)
    scores.set(q("discovery","standing"),.99)
    scores.set(test("turn",0),.99)
    scores.set(test("turn",1),.99)
    assert.equal(await submit("layout",layout),quiet)
    assert.deepEqual(observed(test("turn",1)),[evidence([layout])])
    scores.set(test("turn",0),.01)
    assert.match(await submit("evidence",source),/Practice nomination only/)
    assert.deepEqual(observed(test("turn",0)),[evidence([source])])
    assert.deepEqual(observed(test("turn",1)),[])
    for (const prohibited of [.5,.99]) {
      scores.set(q("permission","prohibited"),prohibited)
      assert.equal(await submit("prohibited"+prohibited,source),quiet)
      assert.equal(observed(q("permission","prohibited")).length,1)
      assert.deepEqual(observed(test("turn",0)),[])
    }
    scores.clear()
    console.log(host,"Verified turn suppression, permission and quotation request")
    // Only Codex delivers separate annotation fields to this hook.
    if(host!=="codex") continue
    await install("field",[decoration,source],
      ["Leave the sketch off the invitation.","Record test failures before fixing them."],
      ["Drop the illustration from the cover.","Include the measured response time."])
    await install("recovery",[source,task],
      ["Identify the publication for each statistic.","Write a program to check prices."],
      ["List a reference beside every claim.","Create a poster for this event."])
    scores.set(q("discovery","practice"),.99)
    scores.set(q("discovery","product"),.99)
    scores.set(q("mixed","independent"),.5)
    scores.set(q("mixed","assigned"),.99)
    scores.set(q("field","assigned",1),.99)
    scores.set(q("novelty","novel"),.99)
    scores.set(test("field",0),.99)
    scores.set(test("field",1),.99)
    assert.equal(await submit("local",mixed(decoration)),quiet)
    assert.deepEqual(observed(test("field",1)),[evidence(decoration)])
    scores.set(test("field",0),.5)
    assert.equal(await submit("uncertain",mixed(source)),quiet)
    assert.deepEqual(observed(test("field",0)),[evidence(source)])
    assert.deepEqual(observed(test("field",1)),[])
    scores.set(test("field",0),.01)
    assert.match(await submit("method",mixed(source)),/Session practices:/)
    assert.deepEqual(observed(test("field",0)),[evidence(source)])
    assert.deepEqual(observed(test("turn",0)),[evidence([source,task])])

    // A missed method receives a second look. The nominated comment is
    // still checked against every human field before an invitation.
    scores.set(q("mixed","independent"),.99)
    scores.set(q("mixed","assigned"),.01)
    scores.set(test("recovery",1),.99)
    positives.set(test("recovery",0),new Set([evidence(source)]))
    scores.set(q("recovery-scope","assigned"),.99)
    for (const veto of [.01,.5,.99]) {
      scores.set(q("recovery-scope","veto"),veto)
      const result=await submit("recover"+veto,mixed(source))
      if(veto===.01) assert.match(result,/Session practices:/)
      else assert.equal(result,quiet)
      assert.deepEqual(observed(test("recovery",0)).sort(),[evidence(source),evidence(task)].sort())
      assert.deepEqual(observed(test("recovery",1)),[evidence(source)])
      assert.deepEqual(observed(q("recovery-scope","veto")),[JSON.stringify({nominated:source,humanFields:[source,task]})])
      assert.deepEqual(observed(test("field",0)),veto===.01?[evidence(source)]:[])
    }
    console.log(host,"Verified field suppression and recovery with independent scope checks")
  } finally { await p.close() }
}
