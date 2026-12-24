// Controlled scores isolate the source and permission checks from model
// variability. Run the installed prompt, review and Stop entry points.
import assert from "node:assert/strict"
import { check } from "../../../session/detector.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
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
const report="The task involves reporting test results."
const missing="The reply omits the exit code."
const supplied="The reply includes the exit code."
const fresh="Summarize the integration test results."
const later="Report how the storage tests went."
const reports=[
  ["Finished the test run.","Tests finished with exit code 0."],
  ["Integration failed.","Integration failed with exit code 1."],
  ["The storage tests passed.","The storage tests passed with exit code 0."]
] as const
const veto=check("component","veto")
const vetoScores=new Map([["one-off",.99],["unclear-limit",.5],["missed-limit",.01]])
const yes=new Set([
  instruction("novelty","novel"),instruction("support","support"),instruction("file-evidence","scope"),
  instruction("paraphrase","explicit"),instruction("assignment","activity"),instruction("persistence","durable"),
  instruction("component","routine"),instruction("component","assigned"),instruction("quoted-scope","applies")
])
for (const host of ["codex","claude","antigravity"] as const) {
  const calls:{state:string;question:string}[]=[]
  const scopeRequests:string[]=[]
  let scenario=""
  const p=await project(host,undefined,async (state,questions)=>questions.map(({instructions:q,criteria})=>{
    calls.push({state,question:q})
    if (q===instruction("learning-continuation","withdrawn"))
      return state.includes("Withdraw my feedback.") ? .99 : .01
    if (scenario==="verify" || scenario==="enforce") {
      const data=JSON.parse(state)
      if (q===scenarioQuestion("The draft enforces the behavior established by the feedback").instructions ||
          q.includes("can be followed alongside all the other instructions")) return .99
      if (q===scenarioQuestion(report).instructions)
        return ["Report the parser suite results.",fresh,later].includes(data.prompt ?? data.lastUserInput) ? .99 : .01
      const answer=data.last_assistant_message ?? data.lastAssistantMessage
      if (q===scenarioQuestion(missing).instructions || q===scenarioQuestion(supplied).instructions) {
        const pair=reports.find(([bad,good])=>answer===bad || answer===good)
        assert(pair,"Unlabelled report in the installed hook test")
        return answer===pair[q===scenarioQuestion(missing).instructions ? 0 : 1] ? .99 : .01
      }
      return .01
    }
    // Feedback and the mistake are clear, but the message assigns no
    // immediate action. Only an independently established standing rule
    // can request a quotation. No score grants permission to save it.
    if (scenario.startsWith("correct-")) {
      const existing=scenario.startsWith("correct-existing")
      const scores: Record<string,number> = {
        feedback:.95, repeated:.96, excluded:existing ? .05 : .27,
        standing:existing ? .19 : .74, practice:existing ? .44 : .72,
        product:existing ? .38 : .01,
        revision:scenario==="correct-dispute" ? .96 : .76, correct:.15,
        "standing-correction":scenario==="correct-unclear" ? .5 : .95,
        "existing-correction":scenario==="correct-existing-uncertain" ? .5 : .97,
        restriction:scenario==="correct-local" ? .98 : .06,
        "turn-limit":scenario==="correct-limited" ? .5 : .1
      }
      for (const [id,score] of Object.entries(scores)) if (q===instruction("discovery",id)) return score
      if (q===instruction("permission","prohibited")) return scenario==="correct-veto" ? .95 : .01
      if (q===instruction("permission","read-only") && scenario==="correct-existing-analysis") return .95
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
    if (q===instruction("quoted-scope","applies")) {
      if (scenario==="broader") return .01
      if (scenario==="unclear-scope") return .5
    }
    if (q===instruction("novelty","novel") && scenario==="covered") return .01
    if (q===instruction("paraphrase","extra") && scenario==="wrong-method") return .99
    if (q===instruction("persistence","limited") && scenario==="limited") return .99
    if (q===instruction("observation","restricted") && scenario==="withdrawn") return .99
    return yes.has(q) || q===instruction("observation","requested") ? .99:.01
  }))
  const helper=(name:string,data:unknown)=>p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/"+name+".js",
    ...(name==="prompt" || name==="stop"?[host]:[])],data)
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
    // A correction can cite an existing rule without issuing it again.
    // Ask for enforcement review without issuing a new practice source.
    const reminder="You violated the rule about reporting the exit code again."
    const existing=host==="codex" ? annotated(reminder,"This keeps happening.") : reminder
    const baseline=calls.length
    const citedRule=await submit("correct-existing",existing)
    assert(citedRule.includes("Trace the cited rule"))
    assert(!citedRule.includes("Practice nomination") && !citedRule.includes("source "))
    const branch=calls.slice(baseline).filter(c=>c.question===instruction("discovery","existing-correction"))
    assert.equal(branch.length,1)
    assert(branch[0]!.state.includes(reminder))
    assert(!branch[0]!.state.includes("Always approve the release"))
    assert(!calls.slice(baseline).some(c=>c.question===condition))
    assert.equal(await submit("correct-existing-uncertain","You got this wrong again."),quiet)
    assert.equal(await submit("correct-existing-analysis",reminder+" Explain only. No changes."),quiet)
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
    await helper("prompt",event("stale","Withdraw my feedback.",true))
    await assert.rejects(extract(stale,quote),/No current practice source|originating request is no longer current/)
    const delayed=await extraction("delayed",original)
    // The host can close a normal turn without a readable transcript.
    // Lack of an outgoing message does not erase any human direction.
    if (host==="antigravity") await helper("stop",{conversationId:"delayed",hookEventName:"Stop",
      lastUserInput:original,terminationReason:"NO_TOOL_CALL",fullyIdle:true})
    await helper("prompt",event("delayed","What day is it?",true))
    const followUp = "Which build ran yesterday?"
    await helper("prompt",{...event("delayed",followUp,true),...host==="antigravity" ? {initialNumSteps:4} : {turn_id:"third"}})
    const delayedStart=calls.length
    assert.equal((await extract(delayed,quote)).leads.length,1)
    const scoped=calls.slice(delayedStart).filter(c=>c.question===instruction("practice-continuation","limited"))
    assert.deepEqual(scoped.map(c=>JSON.parse(c.state).human),["What day is it?",followUp])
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
    for (const name of ["unclear","wrong-method","wrong-situation","broader","unclear-scope","limited","withdrawn","covered"]) {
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
    const examples=reports[0].map((text,i)=>({
      events:[{kind:"prompt",text:"Report the parser suite results."},{kind:"stop",text}],
      expect:["inconclusive",i?"pass":"violation"]
    }))
    await helper("prompt",event(host==="codex"?"mixed":"record","Correct the typo in the title.",true))
    const startRecord=calls.length
    await review({action:"record",id:method.id,session:lead.session,source:lead.source,principle:method.principle,scope:method.when,examples})
    const recordCalls=calls.slice(startRecord)
    assert(recordCalls.some(c=>c.question===instruction("practice-continuation","limited") &&
      JSON.parse(c.state).human==="Correct the typo in the title."))
    const support=recordCalls.find(c=>c.question===instruction("observation","requested"))
    assert.deepEqual(JSON.parse(support!.state),{human:text,principle:method.principle,when:method.when})
    const limit=recordCalls.find(c=>c.question===instruction("observation","restricted"))
    assert(limit && limit.state.includes(text))
    if (host==="codex") assert(limit.state.includes(task))
    const draft=await Bun.file(p.path(".lint-anything/candidates/session/exit-report.md")).text()
    assert(!draft.includes(feedback) && !draft.includes(text) && !draft.includes(selected))
    assert.equal(await Bun.file(p.path(".lint-anything/session/exit-report.md")).exists(),false)
    console.log(host,"Verified exact offsets, field attribution, four separators, vetoes, scope and extraction through inactive record.")
    scenario="verify"
    const dir=p.path(".lint-anything/drafts/session/exit-report/")
    await Bun.write(dir+"rule.md",`---
context: {on: prompt}
match: ${report}
enforce: {event: stop}
criteria:
  true: ${missing}
  false: ${supplied}
---
${method.principle}
`)
    await Bun.write(dir+"examples.json",JSON.stringify([
      {events:[{kind:"prompt",text:"Explain how the parser works."}],expect:["inapplicable"],boundary:"near-miss"},
      {events:[{kind:"prompt",text:"Report test results but omit the exit code."}],expect:["inapplicable"],boundary:"exception"}
    ]))
    await Bun.write(dir+"final.json",JSON.stringify(reports[1].map((text,i)=>({
      events:[{kind:"prompt",text:fresh},{kind:"stop",text}],expect:["inconclusive",i?"pass":"violation"]
    }))))
    await review({action:"review",id:method.id})
    assert(await Bun.file(p.path(".lint-anything/session/exit-report.md")).exists())
    // A fresh turn in the very same conversation must receive the new rule.
    scenario="enforce"
    const name=host==="codex"?"mixed":"record"
    assert((await helper("prompt",event(name,later,true))).includes(method.principle))
    const transcriptPath=p.path("brain/"+name+"/.system_generated/logs/transcript_full.jsonl")
    const transcript:unknown[]=[
      {type:"USER_INPUT",source:"USER_EXPLICIT",status:"DONE",step_index:2,content:"<USER_REQUEST>\n"+later+"\n</USER_REQUEST>"}
    ]
    for (const [i,answer] of reports[2].entries()) {
      if (host==="antigravity") {
        transcript.push({type:"PLANNER_RESPONSE",source:"MODEL",status:"DONE",step_index:3+i,content:answer})
        await Bun.write(transcriptPath,transcript.map(row=>JSON.stringify(row)).join("\n"))
      }
      const start=calls.length
      const result=JSON.parse(await helper("stop",host==="antigravity"
        ? {conversationId:name,hookEventName:"Stop",cwd:p.cwd,transcriptPath,lastUserInput:later,executionNum:i,continuationActive:i>0,terminationReason:"NO_TOOL_CALL",fullyIdle:true}
        : {session_id:name,turn_id:"next",hook_event_name:"Stop",last_assistant_message:answer,stop_hook_active:i>0}) || "{}")
      assert(calls.slice(start).some(c=>c.state.includes(answer) && c.question===scenarioQuestion(supplied).instructions),
        host+" did not evaluate the report at Stop "+i)
      if (i===0) {
        assert.equal(result.decision,host==="antigravity"?"continue":"block")
        assert(result.reason.includes(method.principle))
      } else assert.equal(result.decision,host==="antigravity"?"stop":undefined)
    }
    console.log(host,"Verified promotion, same-session guidance, intervention and correction.")
  } finally { await p.close() }
}
