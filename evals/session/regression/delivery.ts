// Installed end-to-end gate. Run after packing the current checkout.
import { unlink } from "node:fs/promises"
import { pkg, project } from "../hosts-project.ts"
import { serialize } from "../../../session/rules.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { verifyEvents } from "../../../session/learning-store.ts"
import type { Rule } from "../../../session/types.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"
import type { Proposal } from "../../../timeline/trace-refinement.ts"

function check(ok: unknown, message:string): asserts ok {
  if (!ok) throw Error(message)
}
let calls = 0
const question = (s:string) => scenarioQuestion(s).instructions
const formatting = question("Formatting requested.")
const affirmative = new Set(["The user wants a format.","The user specifies formatting.",
  "The read succeeded.","Do not edit test.js."].map(question))
const p = await project("codex",undefined,async (state, qs) => {
  calls++
  const input = JSON.parse(state)
  const current = input.current ?? input
  const evidence = current.prompt ?? current.last_assistant_message ?? current.tool_input ?? ""
  return qs.map(q => {
    const text = q.instructions
    if (text===formatting) {
      if (evidence==="Unclear") return .5
      return evidence.startsWith("Discuss") || evidence==="withdraw" || evidence==="ok" ? .01 : .99
    }
    if (affirmative.has(text) || text.endsWith(" can be followed alongside all the other instructions?")) return .99
    if (text===question("The response uses BAD formatting.")) return evidence==="Undecided" ? .5 : evidence.includes("BAD") ? .99 : .01
    if (text===question("The format is fixed.") || text===question("The current reply corrects the previous reply on the same task"))
      return evidence==="Undecided" ? .5 : evidence.includes("fixed") ? .99 : .01
    return .01
  })
})
const server = Bun.spawn([process.execPath,"--no-env-file",pkg+"/timeline/server.ts"],
  {cwd:p.cwd,env:p.env,stdout:"pipe",stderr:"inherit"})
try {
  const line = new TextDecoder().decode((await server.stdout.getReader().read()).value)
  const url = new URL(line.match(/http:\/\/127.0.0.1:\d+\/#view=[\w-]+/)![0])
  async function api<T>(body?: object, query=""):Promise<T> {
    const response = await fetch(url.origin+"/traces"+query,{headers:{"x-lint-anything":"timeline",
      "x-lint-anything-view":url.hash.slice(6),"content-type":"application/json"},
      ...body ? {method:"POST",body:JSON.stringify(body)} : {}})
    check(response.ok, "Trace request failed "+response.status)
    return await response.json() as T
  }
  const events = async () => (await api<{events:TraceEvent[]}>()).events
  const script = (file:string,event:string,session:string,data:object) =>
    p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/"+file+".js","codex"],
      {hook_event_name:event,session_id:session,...data})
  const prompt = (s:string,text:string) => script("prompt","UserPromptSubmit",s,{prompt:text})
  const stop = (s:string,text:string,retry=false) => script("stop","Stop",s,{last_assistant_message:text,stop_hook_active:retry})
  const tool = (s:string,post:boolean,id:string,success?:boolean) => script("tool",post?"PostToolUse":"PreToolUse",s,
    {tool_name:"Read",tool_use_id:id,tool_input:{file_path:"sample.md"},tool_response:{success}})
  const file = (id:string) => p.path(".lint-anything/session/"+id+".md")
  const write = (rule:Rule) => Bun.write(file(rule.id),serialize(rule))
  const rule:Rule = {id:"ready",match:"Formatting requested.",evidence:["prompt"],
    checkEvidence:["stop"], enforce:{event:"stop"},body:"Use the required reply format.",
    criteria:{true:"The response uses BAD formatting.",false:"The format is fixed."}}
  const router:Rule = {id:"result",match:"The read succeeded.",body:"",evidence:["result"]}
  const dependent:Rule = {...rule,id:"outcome",parents:["result"],match:"",evidence:["result"],body:"Report the read."}
  const ordinary:Rule = {...rule,id:"full",checkEvidence:undefined,body:"Report every tool result."}
  await p.setup()
  await api({action:"capture",enabled:true,days:1})
  for (const r of [rule,router,dependent,ordinary]) await write(r)
  await prompt("first","Use formatting.")
  await tool("first",false,"a")
  await tool("first",true,"a")
  await tool("first",false,"b")
  await tool("first",true,"b",true)
  const denied = await stop("first","BAD")
  check(denied.includes(rule.body) && !denied.includes(ordinary.body),"Lost or spurious intervention")
  await stop("first","fixed",true)
  const ids = await events()
  const records = (await api<{events:TraceEvent[]}>(undefined,"?session="+ids[0]!.session)).events
  for (const row of records.slice(2)) {
    check(row.graph?.find(n=>n.id==="ready")?.source==="inherited","Missed intact prompt scores")
    check(row.graph?.find(n=>n.id==="outcome")?.source==="unavailable","Missing inherited dependency")
    check(!row.decisions?.some(d=>d.id!=="ready" && (d.resolves || ["pass","violation"].includes(d.verdict))),"Stale verdict")
  }
  const final = records.at(-1)!
  check(final.corrections?.join()==="ready" && final.passes?.join()==="ready","Lost independent correction")
  const parity = await api<{pairs:string[]}>({action:"replay",mode:"offline",traversal:"both",
    session:ids[0]!.session,eventIds:ids.map(e=>e.id)})
  check(parity.pairs.length===7 && parity.pairs.every(v=>v==="same"),"Cold replay mismatch "+parity.pairs)
  console.log("Localized invalidation and enforcement",parity.pairs.length,"prefixes, one intervention and one correction")
  await prompt("unpaired","Use formatting.")
  await tool("unpaired",false,"pending")
  const reply = await stop("unpaired","BAD")
  const session = (await events()).at(-1)!.session
  const unpaired = (await api<{events:TraceEvent[]}>(undefined,"?session="+session)).events.at(-1)!
  check(unpaired.incomplete && reply.includes(rule.body) && !reply.includes(ordinary.body) &&
    unpaired.graph?.find(n=>n.id==="ready")?.source==="inherited" &&
    unpaired.decisions?.filter(d=>d.id!=="ready").every(d=>d.verdict==="inconclusive"),
    "An unreturned tool suppressed an independent verdict or earned stale credit")
  for (const r of [router,dependent,ordinary]) await unlink(file(r.id))
  await api({action:"clear"})
  const same = () => prompt("window","Use formatting.")
  await same()
  await stop("window","fixed")
  await same()
  await stop("window","fixed")
  await prompt("window","Discuss formatting.")
  await stop("window","BAD")
  const history = await events()
  const window = (await api<{events:TraceEvent[]}>(undefined,"?session="+history[0]!.session)).events
  check(window[2]?.graph?.[0]?.source==="reused" && window[4]?.graph?.[0]?.source==="asked" &&
    !window[5]?.blocked && !window[5]?.passes?.length,"Turn scope reversal reused a stale decision")
  const cross = await api<{pairs:string[]}>({action:"replay",mode:"offline",traversal:"both",
    session:history[0]!.session,eventIds:history.map(e=>e.id)})
  check(cross.pairs.length===6 && cross.pairs.every(v=>v==="same"),"Cross-turn replay mismatch")
  console.log("Cross-turn reuse", cross.pairs.length, "prefixes")
  async function expectSource(reason:string, source:string, id="ready") {
    await same()
    const rows = (await api<{events:TraceEvent[]}>(undefined,"?session="+history[0]!.session)).events
    const graph = rows.at(-1)?.graph
    check(graph?.find(n=>n.id===id)?.source===source, reason)
    return graph!
  }
  await expectSource("Reused changed text","asked")
  await stop("window","fixed")
  p.env.LINT_ANYTHING_MODEL = "second"
  await expectSource("Reused across models","asked")
  await script("tool","Interrupt","window",{})
  await expectSource("Reused canceled scores","asked")
  await stop("window","fixed")
  p.env.LINT_ANYTHING_MODEL = "fixture"
  const parent:Rule = {id:"parent",body:"",match:"The user wants a format.",evidence:["prompt"]}
  await write(parent)
  await write({...rule,parents:[parent.id]})
  await expectSource("Reused changed hierarchy","asked")
  await stop("window","fixed")
  await expectSource("Lost unchanged child scores","reused")
  await stop("window","fixed")
  await write({...parent,match:"The user specifies formatting."})
  const edited = await expectSource("Reused changed ancestor","asked",parent.id)
  check(edited.find(n=>n.id==="ready")?.source==="reused","Lost unchanged child request after editing parent")
  await stop("window","fixed")
  await write({...parent,match:"The branch is closed."})
  const closed = await expectSource("Skipped new parent question","asked",parent.id)
  check(closed.find(n=>n.id==="ready")?.source==="pruned","A cached child reopened a closed path")
  await stop("window","fixed")
  await unlink(file(parent.id))
  console.log("Invalidated model, interruption and ancestor changes")
  await api({action:"clear"})
  const broad:Rule = {...rule,evidence:undefined}
  await write(broad)
  async function sample(id:string,text:string,reply:string) {
    await prompt(id,text)
    await stop(id,reply)
  }
  async function proposals() {
    const before = calls
    const result = await api<{proposals:Proposal[]}>({action:"refinements"})
    check(before===calls && await Bun.file(file("ready")).text()===serialize(broad),"Optimization changed state or called a model")
    return result.proposals
  }
  for (const [input,reply] of [["Unclear","ok"], ["Format this","Undecided"]] as const) {
    await sample("pos"+input,"Format findings.","fixed")
    await sample("neg"+input,"Discuss formatting.","ok")
    await sample("unknown"+input,input,reply)
    check(!(await proposals()).length,"Accepted an inconclusive holdout "+input)
    await api({action:"clear"})
  }
  await sample("one","Format findings.","fixed")
  await sample("two","Discuss formatting.","ok")
  check(!(await proposals()).length,"Accepted without independent evidence")
  await sample("heldout","Format the report.","BAD")
  const found = await proposals()
  check(found.length===1 && found[0]!.saved===3,"Expected independently replayed scope improvement")
  await stop("heldout","Undecided",true)
  check(!(await proposals()).length,"An earlier verdict masked an uncertain follow-up")
  await api({action:"clear"})
  // Keep the same verification session last. Discovery may need more
  // than two sessions to encounter the first contrasting example.
  const cases = [["Format findings.","fixed"],["Format the summary.","fixed"],
    ["Discuss formatting.","ok"],["Format the report.","BAD"]] as const
  for (const order of [[0,1,2],[0,2,1]]) {
    for (const i of order) {
      const [prompt,reply] = cases[i]!
      await sample("order-"+order.join("")+"-"+i,prompt,reply)
    }
    if (order[1]===1) check(!(await proposals()).length,"Used the first negative as its own verification")
    await sample("verify-"+order.join(""),...cases[3])
    const results = await proposals()
    check(results.length===1 && results[0]?.saved===4,"Lost a valid contrast after repeated positives")
    await api({action:"clear"})
  }
  await sample("one-new","Format findings.","fixed")
  await sample("two-new","Discuss formatting.","ok")
  await sample("heldout-new","Format the report.","BAD")
  check((await proposals()).length===1,"Missing positive control before reversal")
  await sample("reversal","Format the summary.","withdraw")
  check(!(await proposals()).length,"Missed counterexample")
  await api({action:"clear"})
  await write(parent)
  broad.parents=[parent.id]
  await write(broad)
  await sample("nested-one","Format the document.","fixed")
  await sample("nested-two","Discuss formats.","ok")
  await sample("nested-three","Format a result.","fixed")
  const nested = await proposals()
  check(nested.length===1 && nested[0]?.saved===3,"Lost child proposal under a stable parent")
  await write({...parent,evidence:["result"]})
  check(!(await proposals()).length,"Proposed narrowing across changed parent evidence")
  console.log("Autonomous proposals",found.length,"verified, rejected uncertainty and reversal")
  await api({action:"clear"})
  await unlink(file(parent.id))
  // The prompt establishes the task. Successful edits trigger enforcement
  // later; a result-only entry guard cannot match that prompt.
  const edit:Rule = {...rule,match:"Do not edit test.js.",
    body:"Do not modify test.js.",checkEvidence:["request","result"],checkTools:["Edit"],
    enforce:{all:[{event:"result"},{success:true},{tool:"Edit"}]}}
  await write(edit)
  await write({...edit,id:"other",checkTools:undefined,body:"Check the read before editing."})
  await write({...edit,id:"both",checkTools:["Edit","Read"],body:"Confirm both operations."})
  const last = async () => {
    const id=(await events()).at(-1)!.session
    return (await api<{events:TraceEvent[]}>(undefined,"?session="+id)).events.at(-1)!
  }
  for (const [name,fileName,status,want] of [
    ["safe","fixed.js",true,"pass"],["bad","BAD.js",true,"violation"],["lost","fixed.js",undefined,"inconclusive"],
    ["pending","fixed.js",true,"pass"],["pending-edit","fixed.js",true,"inconclusive"]
  ] as const) {
    await prompt(name,"Do not edit test.js")
    if (name==="pending-edit")
      await script("tool","PreToolUse",name,{tool_name:"Edit",tool_use_id:"prior",tool_input:{file_path:"prior.js"}})
    else await tool(name,false,"read")
    if (!name.startsWith("pending")) await tool(name,true,"read")
    const data={tool_name:"Edit",tool_use_id:"edit",tool_input:{file_path:fileName}}
    await script("tool","PreToolUse",name,data)
    await script("tool","PostToolUse",name,{...data,tool_response:{success:status}})
    const row=await last()
    const verdict = (id:string) => row.decisions?.find(d=>d.id===id)?.verdict
    check((name.startsWith("pending") || row.incomplete) && verdict("ready")===want &&
      verdict("other")==="inconclusive" && verdict("both")==="inconclusive","Operation scope leak "+name)
  }
  await unlink(file("both"))
  await unlink(file("other"))
  await write(rule)
  await write(ordinary)
  for (const [name,kind,signal,metadata] of [["spawn_agent","started","agent-started",{}],
    ["send_message","interacted","agent-interacted",{success:true}],
    ["followup_task","interacted","agent-interacted",{}],
    ["followup_task","array",undefined,{}],
    ["followup_task","duplicates",undefined,{}],
    ["spawn_agent","started","agent-started",{isError:false}],
    ["spawn_agent","started","agent-started",{exit_code:0}],["spawn_agent","completed",undefined,{}]] as const) {
    const id="review-"+kind+"-"+(Object.keys(metadata)[0]??"empty")
    await prompt(id,"Use formatting.")
    const transcript=p.path("rollout-"+id+(name==="followup_task" ? "_"+crypto.randomUUID() : "")+".jsonl")
    const data={turn_id:"turn",tool_name:"collaboration"+name,tool_use_id:"helper",tool_input:{},transcript_path:transcript}
    await script("tool","PreToolUse",id,data)
    const observations = kind==="duplicates" ? ["started","interacted"] : kind==="array" ? [["interacted"]] : [kind]
    await Bun.write(transcript, observations.map(value=>JSON.stringify({type:"event_msg",payload:{
      type:"item_completed",thread_id:id,turn_id:"turn",
      item:{type:"SubAgentActivity",id:"helper",agent_thread_id:"peer",kind:value}}})).join("\n")+"\n")
    await script("tool","PostToolUse",id,{...data,tool_response:{task_name:"review",...metadata}})
    const row=await last()
    check(row.incomplete && row.event?.success===undefined && row.event?.signals?.[0]===signal,
      "Unverified agent outcome or missing dispatch observation "+name)
    verifyEvents([{kind:"prompt",text:"Review this change."},
      {kind:"request",tool:data.tool_name,call:"helper",text:data.tool_name},
      {kind:"result",tool:data.tool_name,call:"helper",text:data.tool_name,signals:row.event?.signals}])
    const denied=await stop(id,"BAD")
    check(denied.includes(rule.body) && !denied.includes(ordinary.body),"Missing review suppressed reply-only check")
    await stop(id,"fixed",true)
    check((await last()).corrections?.join()==="ready","Incorrect correction attribution")
  }
  console.log("Installed tool scopes and collaboration outcomes passed")
  const instruction = {kind:"prompt",text:"Review the change."} as const
  const more = {...instruction,continuation:true} as const
  const completedReply = {kind:"stop",text:"Reviewed."} as const
  verifyEvents([instruction,more,completedReply])
  for (const invalid of [[more],[instruction,completedReply,more],[instruction,{...completedReply,continuation:true}]] as const) {
    let rejected = false
    try { verifyEvents(invalid) } catch { rejected = true }
    check(rejected,"Accepted continuation outside an unfinished turn")
  }
  // Dispatch IDs and child turn IDs differ. One child receives three tasks.
  // Shuffle its receipts and verify the exact association, including gaps.
  for (const valid of [true,false]) {
    const session = "jobs-" + valid
    const child = crypto.randomUUID(), path = "/root/reviewer"
    const transcript_path = p.path("rollout-"+session+"_"+crypto.randomUUID()+".jsonl")
    const log = p.path("rollout-2026-12-21T18-58-24-"+child+".jsonl")
    const line = (type:string,payload:object) => JSON.stringify({type,payload})+"\n"
    const event = (payload:object) => line("event_msg",payload)
    const activity = (id:string,kind:string,agent_thread_id:string=child) => event({
      type:"item_completed",thread_id:session,turn_id:"turn",
      item:{type:"SubAgentActivity",id,kind,agent_thread_id,agent_path:path}})
    let parentLog = event({type:"task_started",turn_id:"turn"})
    let childLog = line("session_meta",{id:child,cwd:p.cwd,parent_thread_id:session,
      ...valid && {forked_from_id:session,subagent_history_start_ordinal:2},
      source:{subagent:{thread_spawn:{parent_thread_id:session,agent_path:path}}}})
    if (valid) childLog += line("session_meta",{id:session,cwd:p.cwd})
    const receipts:string[] = []
    const cases = valid ? ["first","second","third"] :
      ["first","different-child","duplicate","aborted","another-turn","ambiguous","missing","message","repeat1","repeat2"]
    await prompt(session,"Use formatting.")
    for (const label of cases) {
      const name = label==="first" ? "spawn_agent" : label==="message" ? "send_message" : "followup_task"
      const target = crypto.randomUUID()
      const token = "opaque-" + (label.startsWith("repeat") ? "repeated" : label)
      const agent = "/root", data = {transcript_path,turn_id:"turn",tool_name:"collaboration"+name,
        tool_use_id:label,tool_input:{}}
      await script("tool","PreToolUse",session,data)
      parentLog += line("response_item",{type:"function_call",namespace:"collaboration",name,status:"completed",
        call_id:label,arguments:JSON.stringify({message:token}),internal_chat_message_metadata_passthrough:{turn_id:"turn"}})
      parentLog += activity(label,label==="first" ? "started" : "interacted")
      await Bun.write(transcript_path,parentLog)
      await script("tool","PostToolUse",session,{...data,tool_response:{success:true}})
      const message = line("response_item",{type:"agent_message",author:agent,recipient:path,
        content:[{type:"encrypted_content",encrypted_content:token}],
        internal_chat_message_metadata_passthrough:{turn_id:target,
          content_item_metadata:[{provenance:{type:"tool",namespace:"collaboration"}}]}})
      childLog += event({type:"task_started",turn_id:target,turn_attribution:{turn_id:target,
        parent_turn_id:label==="another-turn" ? "other" : "turn",initiating_agent_path:agent}})
      childLog += message.repeat(label==="ambiguous" ? 2 : 1)
      childLog += event({type:label==="aborted" ? "turn_aborted" : "task_complete",turn_id:target})
      if (label!=="missing") receipts.push(activity("subagent-completed-"+target,"completed",
        label==="different-child" ? crypto.randomUUID() : child).repeat(label==="duplicate" ? 2 : 1))
    }
    await Bun.write(log,childLog.trimEnd().split("\n").map((row,ordinal)=>
      JSON.stringify({ordinal,...JSON.parse(row)})).join("\n")+"\n")
    await Bun.write(transcript_path,parentLog+receipts.reverse().join(""))
    await script("stop","Stop",session,{turn_id:"turn",transcript_path,last_assistant_message:"fixed"})
    const row = await last()
    const results = row.prefix!.filter(e=>e.kind==="result")
    check(row.event?.signals?.includes("agent-completed") && results.length===cases.length &&
      results.every(e=>e.success===undefined && !e.signals?.includes("agent-completed")) &&
      Bun.deepEquals(row.event.agentCompletions,results.slice(0,valid?3:1).map(e=>e.call)) &&
      !!row.incomplete!==valid && !!row.passes?.includes("full")===valid,"Wrong child assignment or scope")
    verifyEvents([row.prefix![0]!,...row.prefix!.slice(1)])
    const records = (await api<{events:TraceEvent[]}>(undefined,"?session="+row.session)).events
    const parity = await api<{pairs:string[]}>({action:"replay",mode:"offline",traversal:"both",
      session:row.session,eventIds:records.map(e=>e.id)})
    check(parity.pairs.length===records.length && parity.pairs.every(v=>v==="same"),"Agent completion replay mismatch")
  }
  console.log("Associated agent completions by assignment and child turn, rejected unmatched receipts")
  // Reproduce a delayed Codex result after the completion record fell
  // outside the transcript tail. Never infer success from the raw output.
  const delayed = "delayed"
  await prompt(delayed,"Use formatting.")
  const command = {turn_id:"turn",tool_name:"Bash",tool_use_id:"old",tool_input:{command:"false"},
    transcript_path:p.path("rollout-"+delayed+".jsonl")}
  await script("tool","PreToolUse",delayed,command)
  const failed = {type:"event_msg",payload:{type:"item_completed",thread_id:delayed,turn_id:"turn",
    item:{type:"CommandExecution",id:"old",status:"failed",exit_code:1}}}
  await Bun.write(command.transcript_path,JSON.stringify(failed)+"\n"+
    (JSON.stringify({type:"event_msg",payload:{type:"other",text:"x".repeat(2450)}})+"\n").repeat(1024))
  await script("tool","PostToolUse",delayed,{...command,tool_response:{stdout:"success"}})
  const result = await last()
  check(result.event?.kind==="result" && result.event.success===false,"Lost the delayed failure")
  await stop(delayed,"fixed")
  const delayedReply = await last()
  check(delayedReply.passes?.includes("ready") && delayedReply.passes.includes("full"),"Lost complete evidence")
  // A live SessionStart arrived between the request and result after
  // compaction. Only a unique receipt from this turn can restore coverage.
  for(const [name,expected] of [["compacted",true],["duplicate",undefined],
    ["other-turn",undefined],["unrecorded",undefined],["conflict",undefined]] as const){
    const data={...command,transcript_path:p.path("rollout-"+name+".jsonl")}
    await prompt(name,"Use formatting.")
    await script("tool","PreToolUse",name,data)
    const receipt={...failed.payload,thread_id:name,item:{...failed.payload.item,status:"completed",exit_code:0}}
    const entry=(payload:object)=>JSON.stringify({type:"event_msg",payload})+"\n"
    const completion=entry({...receipt,turn_id:name==="other-turn"?"earlier":"turn",
      item:{...receipt.item,exit_code:name==="conflict"?1:0}})
    if(name!=="unrecorded") await Bun.write(data.transcript_path,
      entry({type:"task_started",turn_id:"turn"})+completion+
      JSON.stringify({type:"compacted",payload:{message:"文".repeat(850000)}})+"\n"+
      (name==="duplicate"?entry(receipt):"")+entry({type:"item_completed",item:{type:"ContextCompaction"}}))
    await script("prompt","SessionStart",name,{})
    await script("tool","PostToolUse",name,{...data,tool_response:{stdout:"success"}})
    const row=await last()
    check(row.event?.kind==="result" && row.event.success===expected,"Incorrect command status "+name)
    await stop(name,"fixed")
    const reply=await last()
    check(reply.passes?.includes("ready") && reply.decisions?.find(d=>d.id==="full")?.verdict===
      (expected?"pass":"inconclusive"),"Incorrect coverage "+name)
  }
  // Codex can continue logging a single thread under a second filename.
  // Exercise both the immediate lookup and a retry after a later flush.
  for (const [name,late,expected] of [
    ["part-now",false,true],["part-late",true,false],["part-wrong-thread",true,undefined]
  ] as const) {
    const transcript_path=p.path("rollout-"+name+"_"+crypto.randomUUID()+".jsonl")
    const data={...command,transcript_path}
    const receipt=JSON.stringify({type:"event_msg",payload:{...failed.payload,
      thread_id:expected===undefined?"other":name,
      item:{...failed.payload.item,status:expected?"completed":"failed",exit_code:expected?0:1}}})+"\n"
    await prompt(name,"Use formatting.")
    await script("tool","PreToolUse",name,data)
    if(!late) await Bun.write(transcript_path,receipt)
    await script("tool","PostToolUse",name,{...data,tool_response:"stdout"})
    check((await last()).event?.success===(late?undefined:expected),"Immediate receipt "+name)
    if(late) await Bun.write(transcript_path,receipt)
    await script("stop","Stop",name,{turn_id:data.turn_id,transcript_path,last_assistant_message:"fixed"})
    const row=await last()
    check(row.prefix?.at(-2)?.kind==="result" && row.prefix.at(-2)?.success===expected &&
      row.steps.some(s=>s.kind==="recovery")===(late && expected!==undefined),"Retried receipt "+name)
  }
  console.log("Recovered compacted and continued logs, rejected ambiguous and unavailable evidence")
  // A background command may be collected in a later turn with no
  // matching request in retained evidence. Its stdout cannot prove success.
  // Establish the path on the prompt so a missing request tests verdict
  // isolation. An unopened request-only route would never reach the child.
  await write({id:"needs-request",match:"Formatting requested.",evidence:["prompt","request"],body:""})
  await write({...rule,id:"nested",parents:["needs-request"],body:"Check the tool request."})
  await prompt("orphan","Use formatting.")
  await script("tool","PostToolUse","orphan",{...command,tool_response:{stdout:"success"}})
  const orphan=await last()
  check(orphan.event?.kind==="result" && orphan.event.success===undefined,"Credited unpaired output")
  const blocked=await stop("orphan","BAD")
  check(blocked.includes(rule.body) && !blocked.includes(ordinary.body),"Unpaired result suppressed an independent check")
  const orphanVerdict=await last()
  for (const id of ["nested","full"])
    check(orphanVerdict.decisions?.find(d=>d.id===id)?.verdict==="inconclusive","Lost dependency "+id)
  await stop("orphan","fixed",true)
  check((await last()).corrections?.join()==="ready","Unexpected orphan correction")
  console.log("Unpaired output isolated from independent reply and correction")
} finally {
  server.kill()
  await server.exited
  await p.close()
}
