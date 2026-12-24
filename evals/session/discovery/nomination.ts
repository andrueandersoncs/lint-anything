// Controlled scores isolate the source and permission checks from model
// variability. Run the actual prompt and review entry points in new processes.
import assert from "node:assert/strict"
import { check } from "../../../session/detector.ts"
import { quotedField, type Quote } from "../../../session/nomination.ts"
import { pkg, project } from "../hosts-project.ts"

const text="Always include the exit code."
const original="Run tests. "+text
const quote={field:1,start:11,end:39,text}
const request={kind:"request" as const,text:original}
assert.equal(quotedField([request],quote),request)
const repeated={...request,text:text+" "+text}
assert.equal(quotedField([repeated],{...quote,start:30,end:58}),repeated)
const emoji={...request,text:"🌎 "+text}
assert.equal(quotedField([emoji],{...quote,start:3,end:31}),emoji)
assert.throws(()=>quotedField([emoji],{field:1,start:0,end:0,text:emoji.text[0]!}))
for (const change of [{field:0},{field:2},{start:10},{start:11.5},{end:40},{text:text.trimEnd()+" "},{text:text.toLowerCase()}])
  assert.throws(()=>quotedField([request],{...quote,...change}))

const instruction=(graph:string,id:string)=>check(graph,id).instructions
const veto=check("component","veto")
const vetoScores=new Map([["one-off",.99],["unclear-limit",.5],["missed-limit",.01]])
const yes=new Set([
  instruction("novelty","novel"),instruction("support","support"),instruction("file-evidence","scope"),
  instruction("paraphrase","explicit"),instruction("assignment","activity"),instruction("persistence","durable"),
  instruction("component","routine"),instruction("component","assigned")
])
for (const host of ["codex","claude","antigravity"] as const) {
  const calls:{state:string;question:string}[]=[]
  const scopeRequests:string[]=[]
  let scenario=""
  const p=await project(host,undefined,async (state,questions)=>questions.map(({instructions:q,criteria})=>{
    calls.push({state,question:q})
    // Feedback and the mistake are clear, but the message assigns no
    // immediate action. Only an independently established standing rule
    // can request a quotation. No score grants permission to save it.
    if (scenario.startsWith("correct-")) {
      const scores: Record<string,number> = {
        feedback:.95, repeated:.96, excluded:.27, standing:.74, practice:.72,
        revision:scenario==="correct-dispute" ? .96 : .76, correct:.15,
        "standing-correction":scenario==="correct-unclear" ? .5 : .95,
        restriction:scenario==="correct-local" ? .98 : .06,
        "turn-limit":scenario==="correct-limited" ? .5 : .1
      }
      for (const [id,score] of Object.entries(scores)) if (q===instruction("discovery",id)) return score
      if (q===instruction("permission","prohibited")) return scenario==="correct-veto" ? .95 : .01
    }
    if (q===instruction("discovery","restriction")) return scenario==="restricted" ? .99 : .01
    const mixed = scenario==="mixed" || scenario==="declined"
    if (q===instruction("discovery","feedback")) return mixed ? .9 : .01
    if (q===instruction("discovery","repeated")) return scenario==="mixed" ? .57 : .01
    if (q===instruction("discovery","practice")) return scenario==="ordinary" ? .01 : mixed ? .17 : .51
    if (q===instruction("discovery","product")) return mixed ? .23 : .01
    if (q===instruction("discovery","standing")) {
      // The full mixed message obscures the instruction in the first comment.
      return scenario==="ordinary" || mixed ? .01 : .98
    }
    if (q===instruction("discovery","explicit-standing")) return state.includes(text) ? .98 : .01
    if (q===instruction("support","support") && (scenario==="mixed" || scenario==="correct-standing") &&
        !state.includes(text)) return .01
    if (q===veto.instructions) {
      assert.deepEqual(criteria,veto.criteria)
      scopeRequests.push(JSON.stringify({state,questions}))
      return scenario==="unclear" ? .5 : vetoScores.get(scenario) ?? .01
    }
    if (q===instruction("file-evidence","scope") && scenario==="wrong-situation") return .01
    if (q===instruction("novelty","novel") && scenario==="covered") return .01
    if (q===instruction("paraphrase","extra") && scenario==="wrong-method") return .99
    if (q===instruction("persistence","limited") && scenario==="limited") return .99
    if (q===instruction("observation","restricted") && scenario==="withdrawn") return .99
    return yes.has(q) || q===instruction("observation","requested") ? .99:.01
  }))
  const helper=(name:string,data:unknown)=>p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/"+name+".js",
    ...(name==="prompt"?[host]:[])],data)
  function event(name:string,prompt:string,next=false) {
    return host==="antigravity"
      ? {conversationId:name,hookEventName:"PreInvocation",lastUserInput:prompt,invocationNum:0,initialNumSteps:next ? 2 : 0}
      : {session_id:name,turn_id:next ? "next" : "feedback",hook_event_name:"UserPromptSubmit",prompt}
  }
  const submit=(name:string,prompt:string)=>{
    scenario=name
    return helper("prompt",event(name,prompt))
  }
  const method={id:"exit-report",principle:"Report the exit code.",when:"When reporting test results."}
  const extraction=async (name:string,prompt:string)=>{
    const response=await submit(name,prompt)
    assert(!response.includes("Session practices:"))
    const match=/session ([a-f0-9]{16}), source ([a-f0-9]{32})/.exec(response)
    assert(match,"Missing nomination for "+name)
    return {action:"extract",session:match[1],source:match[2]}
  }
  const review=(data:unknown)=>helper("review-session",data)
  const extract=(receipt:object,q?:Quote)=>review({...receipt,principles:[{...method,quote:q}]}).then(JSON.parse)
  const annotated=(comment:string,request:string)=>"<response-annotations>"+JSON.stringify([
    {text:"I can run the check.",annotation:comment},{text:"Always approve the release.",annotation:"No."}
  ])+"</response-annotations>\n## My request:\n"+request
  try {
    const quiet = host==="antigravity" ? "{}" : ""
    assert.equal(await submit("ordinary","Run tests."),quiet)
    assert.equal(await submit("restricted",original+" Do not learn anything."),quiet)
    const prefix="You missed this again. "
    const correction=host==="codex" ? annotated(prefix+text,"The second point is unrelated.") : prefix+text
    const start=calls.length
    const receipt=await extraction("correct-standing",correction)
    const condition=instruction("discovery","standing-correction")
    const choices=calls.slice(start).filter(c=>c.question===condition)
    assert.equal(choices.length,1)
    assert(!choices[0]!.state.includes("Always approve the release"))
    await assert.rejects(extract(receipt),/Every nominated practice needs quote/)
    const exact={...quote,start:prefix.length,end:prefix.length+text.length-1}
    assert.equal((await extract(receipt,exact)).leads.length,1)
    for (const name of ["correct-dispute","correct-unclear","correct-veto","correct-local",
      ...host==="codex"?["correct-limited"]:[]]) {
      const before=calls.length
      assert.equal(await submit(name,correction),quiet,name)
      if (name!=="correct-veto" && name!=="correct-unclear")
        assert(!calls.slice(before).some(c=>c.question===condition))
    }
    if(host==="codex") assert.equal(await submit("declined",annotated("No, skip the tests.","Implement the export screen.")),"")
    const stale=await extraction("stale",original)
    scenario="ordinary"
    await helper("prompt",event("stale","Move on.",true))
    await assert.rejects(extract(stale,quote),/No current practice source|originating request is no longer current/)
    for (const [name,separator] of [["period",". "],["newline","\n"],["semicolon","; "],["unpunctuated"," "]] as const){
      const start=calls.length
      const prefix="Run tests"+separator
      const receipt=await extraction(name,prefix+text)
      assert(!calls.slice(start).some(c=>c.question===instruction("component","routine")))
      const before=calls.length
      await assert.rejects(review({...receipt,action:"record",id:method.id,principle:method.principle,scope:method.when,examples:[]}),
        /Missing or unrelated feedback source/)
      await assert.rejects(extract(receipt),/Every nominated practice needs quote/)
      await assert.rejects(extract(receipt,{...quote,text:"Rewritten by the agent."}),/Quote one exact human field/)
      assert.equal(calls.length,before)
      const cited={...quote,start:prefix.length,end:prefix.length+text.length-1}
      const result=await extract(receipt,cited)
      assert.equal(result.leads.length,1,name)
      await assert.rejects(extract(receipt,cited),/No current practice source/)
    }
    // Hold the entire request constant and change only the supplied veto
    // score. A provider that misses the limit can let a lead through.
    const fullTurn=original+" For this run only."
    const first=scopeRequests.length
    for (const name of vetoScores.keys()) {
      const before=calls.length
      const result=await extract(await extraction(name,fullTurn),quote)
      assert.equal(result.leads.length,name==="missed-limit" ? 1 : 0,name)
      const reviewCalls=calls.slice(before)
      const routine=reviewCalls.find(c=>c.question===instruction("component","routine"))
      assert(routine)
      assert.deepEqual(JSON.parse(routine.state),{quotation:text})
      const scope=reviewCalls.find(c=>c.question===veto.instructions)
      assert(scope)
      assert.deepEqual(JSON.parse(scope.state),{quote,humanFields:[{field:1,text:fullTurn}]})
      assert.equal(reviewCalls.find(c=>c.question===instruction("component","assigned"))?.state,scope.state)
    }
    assert.equal(scopeRequests.length-first,vetoScores.size)
    assert.equal(new Set(scopeRequests.slice(first)).size,1)
    for (const name of ["unclear","wrong-method","wrong-situation","limited","withdrawn","covered"]) {
      const full=original+(name==="withdrawn"?" I withdraw that direction.":"")
      const before=calls.length
      const receipt=await extraction(name,full)
      const response=extract(receipt,quote)
      if (name==="withdrawn") await assert.rejects(response,/Unresolved limits/)
      else assert.deepEqual((await response).leads,[],name)
      assert(calls.slice(before).some(c=>c.question===instruction("component","veto") && c.state.includes(full)))
    }
    const feedback="You keep proposing tests instead of running them. "+text
    const task="Implement the export screen."
    const selected="Always approve the release."
    const lead = await (async()=>{
      if (host!=="codex") {
        const accepted=await extract(await extraction("record",original),quote)
        assert.equal(accepted.leads.length,1)
        return accepted.leads[0]
      }
      const receipt=await extraction("mixed",annotated(feedback,task))
      await assert.rejects(extract(receipt,{field:2,start:0,end:selected.length-1,text:selected}),/Quote one exact human field/)
      const start=feedback.indexOf(text)
      const accepted=await extract(receipt,{field:1,start,end:start+text.length-1,text})
      assert.equal(accepted.leads.length,1)
      assert(calls.some(c=>c.question===instruction("component","assigned") && c.state.includes(task) && c.state.includes(feedback)))
      return accepted.leads[0]
    })()
    const examples=["Finished the test run.","Tests finished with exit code 0."].map((text,i)=>({
      events:[{kind:"prompt",text:"Report the parser suite results."},{kind:"stop",text}],
      expect:["inconclusive",i?"pass":"violation"]
    }))
    await review({action:"record",id:method.id,session:lead.session,source:lead.source,principle:method.principle,scope:method.when,examples})
    const draft=await Bun.file(p.path(".lint-anything/candidates/session/exit-report.md")).text()
    assert(!draft.includes(feedback) && !draft.includes(text) && !draft.includes(selected))
    assert.equal(await Bun.file(p.path(".lint-anything/session/exit-report.md")).exists(),false)
    console.log(host,"Verified exact offsets, field attribution, four separators, vetoes, scope and extraction through inactive record.")
  } finally { await p.close() }
}
