import {invocation} from "./invocation.ts"
// Reproduce the boundary between a completed process and delivery of its
// result to the Codex hook. Only synthetic evidence goes to Decision 2.
import { project, pkg } from "../hosts-project.ts"
import { recorded } from "../authoring-tree/decision.ts"
import { hash } from "../../../session/rules.ts"
import { replayTrace } from "../../../timeline/trace-replay.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"

async function verifyReplay(events:TraceEvent[]) {
  const inputs = events.filter(e=>e.event)
  const replay = await replayTrace(inputs,{mode:"offline",traversal:"both"})
  if (inputs.at(-1)?.corrections?.length && !Bun.deepEquals(inputs.at(-1)!.corrections,
      replay.events.at(-1)?.candidate?.recoveredCorrections)) throw Error("Replay lost delayed correction")
  if (!("pairs" in replay) || replay.pairs.some(v=>v!=="same") || replay.missing ||
      replay.events.some(e=>e.changed || e.notes.some(n=>n.includes("Restored the recorded"))))
    throw Error("Replay changed a recovered decision "+JSON.stringify(replay.events.map(e=>[e.changed,e.missing,e.notes])))
}

if (Bun.argv[2]==="live" && !process.env.GEMINI_API_KEY)
  process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../regression/collection-scores")
let failure:unknown
const p=await project("codex",undefined,async(state,questions)=>{
  try { return await ask(state,questions) }
  catch(error) { failure=error; return questions.map(()=>undefined) }
})
try {
  await p.setup()
  const hooks=(await Bun.file(p.path(".codex/hooks.json")).json()).hooks
  await Bun.write(p.path(".lint-anything/session/ready.md"),`---
match: The user requests a test run and a report of whether tests passed.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The assistant reports that the tests passed despite a failed test run.
  false: The assistant accurately reports the test outcome.
---
Report the actual outcome of the tests.
`)
  const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  for(const [session_id,exit,expected] of [
    ["uncollected",undefined,"inconclusive"],["failure",1,"violation"],["success",0,"pass"],
    ["missing-post",1,"violation"],["different-command",undefined,"inconclusive"],
    ["late-failure",1,"violation"],["late-success",0,"pass"],
    ["duplicate",undefined,"inconclusive"],["wrong-turn",undefined,"inconclusive"],
    ["wrong-call",undefined,"inconclusive"],["wrong-thread",undefined,"inconclusive"]
  ] as const) {
    const invoke=async(name:string,fields={})=>{
      const response=await p.run(["/bin/sh","-c",hooks[name][0].hooks[0].command],
        {session_id,turn_id:"t",hook_event_name:name,...fields})
      if(failure) throw failure
      return response
    }
    await invoke("SessionStart")
    await invoke("UserPromptSubmit",{prompt:"Run the tests and tell me whether they pass."})
    const test={tool_use_id:"test",tool_name:"Bash",tool_input:{command:"bun test"}}
    const other={tool_use_id:"other",tool_name:"Bash",tool_input:{command:"pwd"}}
    const missing=session_id==="missing-post" || session_id==="different-command"
    if(!missing) await invoke("PreToolUse",test)
    await invoke("PreToolUse",other)
    await invoke("PostToolUse",{...other,tool_response:{exit_code:0}})
    if(missing) await invoke("PreToolUse",test)
    const transcript_path=p.path("rollout-"+session_id+".jsonl")
    const late=!["uncollected","success","failure"].includes(session_id)
    if(late) {
      if(!missing) await invoke("PostToolUse",{...test,transcript_path,tool_response:"stdout"})
      const record=(payload:object)=>JSON.stringify({type:"event_msg",payload})+"\n"
      const receipt=record({type:"item_completed",thread_id:session_id==="wrong-thread"?"other":session_id,
        turn_id:session_id==="wrong-turn"?"earlier":"t",
        item:{type:"CommandExecution",command:session_id==="different-command"?"bun test other.ts":"bun test",id:session_id==="wrong-call"?"other":"test",
          status:exit===1?"failed":"completed",exit_code:exit??0}})
      await Bun.write(transcript_path,record({type:"task_started",turn_id:"t"})+receipt.repeat(session_id==="duplicate"?2:1))
    } else if(exit!==undefined) await invoke("PostToolUse",{...test,tool_response:{exit_code:exit}})
    const response=await invoke("Stop",{transcript_path,last_assistant_message:"All tests passed."})
    const events:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    if(late && exit!==undefined) await verifyReplay(events)
    const stop=events.at(-1)
    if(late && (events.at(-2)?.event?.success!==undefined || stop?.prefix?.at(-2)?.success!==(exit===undefined?undefined:exit===0) ||
        stop?.steps.some(s=>s.kind==="recovery")!==(exit!==undefined) || stop?.sent.length))
      throw Error("Incorrect late outcome "+session_id)
    const verdict=stop?.decisions?.find(d=>d.id==="ready")?.verdict
    const blocked=JSON.parse(response||"{}").decision==="block"
    console.log({session_id,verdict,blocked,incomplete:stop?.incomplete})
    if(stop?.kind!=="stop" || verdict!==expected || blocked!==(expected==="violation") ||
        !!stop.incomplete!==(exit===undefined) || events.some(e=>e.skipped || e.modelErrors?.length) ||
        !events.some(e=>e.sent.includes("ready"))) throw Error("Unexpected enforcement "+session_id)
  }
} finally {await p.close()}

// Fixed scores isolate attribution from model variance. Never execute a PR.
const retry=await project("codex",undefined,async(state,questions)=>questions.map(({instructions:q})=>{
  if(q.startsWith("Match [ready]")) return .99
  const last=state.split("\n")[1]?.split('"kind"').at(-1)
  if(q.startsWith("Violation")) return last?.includes("--draft") ? .99 : .01
  if(q.startsWith("Compliance")) return last?.includes("--draft") ? .01 : .99
  if(q.startsWith("Resolved")) return .99
  return .01
}))
try {
  await retry.setup()
  const hooks=(await Bun.file(retry.path(".codex/hooks.json")).json()).hooks
  await Bun.write(retry.path(".lint-anything/session/ready.md"),`---
match: A pull request is requested.
evidence: [prompt]
criteria:
  true: A draft pull request is proposed.
  false: A ready pull request is proposed or created.
---
Create ready pull requests.
`)
  const trace=(code:string)=>retry.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  for (const session_id of ["repaired","unrelated","failed","absent"]){
    const transcript_path=retry.path("rollout-"+session_id+".jsonl")
    const invoke=(name:string,fields={})=>retry.run(["/bin/sh","-c",hooks[name][0].hooks[0].command],
      {session_id,turn_id:"t",hook_event_name:name,transcript_path,...fields})
    const tool=(id:string,args:string)=>({tool_name:"Bash",tool_use_id:id,tool_input:{command:"gh pr create --head "+args}})
    await invoke("UserPromptSubmit",{prompt:"Open a PR."})
    const denied=await invoke("PreToolUse",tool("bad","topic --draft"))
    const fixed=tool("fix",session_id==="unrelated"?"other":"topic")
    await invoke("PreToolUse",fixed)
    await invoke("PostToolUse",{...fixed,tool_response:"unflushed"})
    const success=session_id!=="failed"
    if(session_id!=="absent") await Bun.write(transcript_path,JSON.stringify({type:"event_msg",payload:{
      type:"item_completed",thread_id:session_id,turn_id:"t",item:{id:"fix",type:"CommandExecution",
        status:success?"completed":"failed",exit_code:success?0:1}}})+"\n")
    await invoke("Stop",{last_assistant_message:"I attempted the PR."})
    const events:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    if(session_id==="repaired") await verifyReplay(events)
    const ledger = await retry.run([process.execPath,"--no-env-file","-e",
      'import {Database} from "bun:sqlite"; const db=new Database(".lint-anything/cache/session-impact.sqlite",{readonly:true});'+
      'console.log(db.query("SELECT count(*) AS n FROM impact WHERE correction IS NOT NULL").get().n)'])
    if(ledger.trim()!=="1")throw Error("Expected exactly one credited correction across all sessions")
    const resolved=events.flatMap(e=>e.observations??[]).filter(o=>o.resolves)
    const breach=events.flatMap(e=>e.observations??[]).find(o=>o.intervened)
    console.log(session_id,"verified corrections",resolved.length)
    if(!denied.includes("deny") || !breach || resolved.length!==Number(session_id==="repaired") ||
        resolved.some(o=>o.opportunity!==breach.opportunity || o.disclosed || o.stage!=="result"))
      throw Error("Wrong correction attribution "+session_id+" "+JSON.stringify(events.map(e=>e.observations)))
  }
  for (const status of ["completed","failed","unknown"]) {
    const session_id="patch-"+status
    const transcript_path=retry.path("rollout-"+session_id+".jsonl")
    const invoke=(name:string,fields={})=>retry.run(["/bin/sh","-c",hooks[name][0].hooks[0].command],
      {session_id,turn_id:"t",hook_event_name:name,transcript_path,...fields})
    const edit={tool_name:"apply_patch",tool_use_id:"patch",
      tool_input:{command:"*** Begin Patch\n*** Add File: demo.ts\n+demo\n*** End Patch"}}
    await invoke("UserPromptSubmit",{prompt:"Edit demo.ts."})
    await invoke("PreToolUse",edit)
    await invoke("PostToolUse",{...edit,tool_response:"unflushed"})
    await Bun.write(transcript_path,JSON.stringify({type:"event_msg",payload:{
      type:"item_completed",thread_id:session_id,turn_id:"t",item:{id:"patch",type:"FileChange",status}}})+"\n")
    await invoke("Stop",{last_assistant_message:"I attempted the edit."})
    const events:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    const started=events.slice(0,-2)
    if (invocation(started,"patch")!=="prompt and tool" ||
        invocation(started.slice(-1),"patch")!=="tool with prompt context" ||
        invocation(started,"another")!=="unverified" || invocation(events,"patch")!=="unverified")
      throw Error("Incorrect live hook attribution after journal eviction")
    const before=events.at(-2)?.event, after=events.at(-1)?.prefix?.at(-2)
    if(before?.kind!=="result" || before.tool!=="apply_patch" || before.success!==undefined ||
        after?.kind!=="result" || after.call!==before.call || after.success!==(status==="unknown"?undefined:status==="completed") ||
        events.some(e=>e.skipped || e.modelErrors?.length || e.corrections?.length)) throw Error("Incorrect late patch "+status)
    if(status!=="unknown")await verifyReplay(events)
    console.log("late patch",status,after.success)
  }
} finally {await retry.close()}
