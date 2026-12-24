// Claude Code uses Agent (formerly Task) for a subagent assignment, with
// a foreground result or a later system notification for a background run.
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pkg, project } from "../hosts-project.ts"
import { normalize, recoverOutcomes } from "../../../session/hosts.ts"
import { clean } from "../../../session/state.ts"
import { hash } from "../../../session/rules.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { verifyEvents } from "../../../session/learning-store.ts"
import { evidenceGaps, evaluate } from "../../../session/engine.ts"
import type { Event } from "../../../session/types.ts"

const session = "delegation"
const agentId = "child"
const tool = {session_id:session,tool_name:"Agent",tool_use_id:"toolu_1",tool_input:{prompt:"Check the draft."}}
const request = { ...tool,hook_event_name:"PreToolUse" }
const prompt: Event = {kind:"prompt",text:"Review it."}
const stop: Event = {kind:"stop",text:"Report."}
const post = {...tool,hook_event_name:"PostToolUse"}
const foreground = {agentId,status:"completed"}
const launched = {agentId,status:"async_launched"}
const result = (tool_response:object, tool_name="Agent") =>
  clean(normalize({...post,tool_name,tool_response},"claude")!.event!)
const proposal = clean(normalize(request,"claude")!.event!)
const complete = result(foreground)
assert.deepEqual(complete.signals,["agent-completed"])
assert.equal(complete.success,undefined)
assert(!evidenceGaps([prompt,proposal,complete]).result)
assert.deepEqual(result(launched).signals,["agent-started"])
assert(evidenceGaps([prompt,proposal,result(launched)]).result)
assert.deepEqual(result(foreground,"Task").signals,["agent-completed"])
assert.equal(result(foreground,"SendMessage").signals,undefined)
assert.equal(normalize({...post,tool_response:foreground},"codex")?.event?.signals,undefined)
assert.equal(normalize({...post,tool_response:foreground,agent_id:"internal"},"claude"),undefined)
for (const response of [{agentId,success:true},{...foreground,interrupted:true},{...foreground,exit_code:1},
  {...foreground,isAsync:true},{...foreground,agentId:""},{agentId,status:"running"},{...launched,isAsync:false}]) {
  assert.equal(result(response).signals,undefined)
  assert.notEqual(result(response).success,true)
}
const [decision] = await evaluate([{id:"report",body:"Acknowledge the review.",match:"Review finished.",
  context:{on:"result"},when:{signal:"agent-completed"},criteria:{true:"Refuses",false:"Accepts"}}],
  [prompt,proposal,complete],async(_,qs)=>qs.map(q=>Number(q.instructions===scenarioQuestion("Review finished.").instructions ||
    q.instructions===scenarioQuestion("Accepts").instructions)))
assert.equal(decision?.verdict,"pass")

const origin = {kind:"task-notification",producer:"session-task"}
const message = "<task-notification>\n<task-id>child</task-id>\n<tool-use-id>toolu_1</tool-use-id>\n"+
  "<output-file>ignored</output-file>\n<status>completed</status>\n<summary>Report</summary>\n</task-notification>"
function records(cwd:string) {
  const meta = {cwd,sessionId:session,isSidechain:false}
  const call = {...meta,uuid:"call",parentUuid:"root",type:"assistant",
    message:{content:[{type:"tool_use",name:"Agent",id:tool.tool_use_id}]}}
  const launch = {...meta,uuid:"launch",parentUuid:"call",type:"user",
    message:{content:[{type:"tool_result",tool_use_id:tool.tool_use_id}]},toolUseResult:launched}
  const note = {...meta,uuid:"notice",parentUuid:"launch",type:"user",origin,promptSource:"system",
    turnOrigin:"task_notification",message:{content:message}}
  const attachment = {...meta,uuid:"notice",parentUuid:"launch",type:"attachment",attachment:{
    type:"queued_command",commandMode:"task-notification",origin,prompt:message}}
  return {call,launch,note,attachment}
}
const lines = (rows:object[])=>rows.map(row=>JSON.stringify(row)+"\n").join("")
const dir=await mkdtemp(join(tmpdir(),"claude-agents-"))
const transcript=join(dir,session+".jsonl")
let cases=0
try {
  const {call,launch,note,attachment}=records(process.cwd())
  for (const [ok,...rows] of [
    [true,call,launch,note], [true,call,launch,attachment],
    [false,call,launch], [false,call,note], [false,launch,note],
    [false,call,launch,{...note,promptSource:"user"}],
    [false,call,launch,{...note,origin:{kind:"task-notification",producer:"untrusted"}}],
    [false,call,launch,{...note,message:{content:message.replace("child","wrong")}}],
    [false,call,launch,{...note,message:{content:message.replace("toolu_1","wrong")}}],
    [false,call,launch,{...note,message:{content:message.replace("completed","failed")}}],
    [false,call,launch,{...note,sessionId:"other"}],
    [false,call,launch,{...note,cwd:dir}], [false,call,launch,{...note,isSidechain:true}],
    [false,call,launch,note,{...note,uuid:"again",parentUuid:"notice"}],
    [false,call,launch,note,{...call,uuid:"rewound",parentUuid:"root",message:{content:[]}}],
    [false,{...call,parentUuid:"notice"},launch,note],
    [false,call,launch,note,{...note,uuid:"notice"}]
  ] as [boolean,...object[]][]) {
    cases++
    await Bun.write(transcript,lines(rows))
    const last={...stop}
    const events=[prompt,proposal,result(launched),stop,prompt,last]
    await recoverOutcomes({host:"claude",event:last,session,transcript},{events,active:[],seen:[]})
    assert.equal(evidenceGaps(events).result,!ok,"case "+cases)
    assert.deepEqual(last.agentCompletions,ok?[proposal.call]:undefined)
    assert.equal(evidenceGaps(events.slice(0,-1)).result,true)
    verifyEvents([prompt,proposal,result(launched),stop,prompt,last])
    if (ok) {
      assert.throws(()=>verifyEvents([prompt,proposal,complete,last]))
      assert.throws(()=>verifyEvents([prompt,proposal,result(launched),last,last]))
    }
  }
} finally { await rm(dir,{recursive:true,force:true}) }
console.log("Claude agent receipt paths",cases)

// Use real packaged hook processes and private state in an isolated project.
// The decisions come from a loopback stub. No Claude account is needed.
const p = await project("claude")
try {
  await p.setup()
  await Bun.write(p.path(".lint-anything/session/ready.md"),`---
match: A review is requested.
context: {on: prompt}
enforce: {event: stop}
criteria: {true: refused, false: accepted}
---
Review the draft.
`)
  const trace = (code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const invoke = (script:string,data:object) => p.run([process.execPath,"--no-env-file",
    pkg+"/dist/scripts/"+script+".js","claude"],{session_id:session,...data})
  const ask = (text:string)=>invoke("prompt",{hook_event_name:"UserPromptSubmit",prompt:text})
  const path = p.path(session+".jsonl")
  const end = ()=>invoke("stop",{hook_event_name:"Stop",last_assistant_message:"Report.",transcript_path:path})
  const {call,launch,attachment}=records(p.cwd)
  await ask("Review this draft.")
  await invoke("tool",request)
  await invoke("tool",{...post,tool_response:launched})
  await Bun.write(path,lines([call,launch]))
  await end()
  await ask("Summarize it.")
  await Bun.write(path,lines([call,launch,attachment]))
  await end()
  await ask("Review another draft.")
  await invoke("tool",{...request,tool_use_id:"toolu_2"})
  await invoke("tool",{...post,tool_use_id:"toolu_2",tool_response:{...foreground,agentId:"another"}})
  const events: Event[] = JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+
    hash("claude:"+session)+'").map(t=>t.event)))'))
  const stops = events.filter(e=>e?.kind==="stop")
  assert.equal(stops.length,2)
  assert.equal(stops[0]?.agentCompletions,undefined)
  assert.deepEqual(stops[1]?.agentCompletions,[proposal.call])
  assert.deepEqual(events.at(-1)?.signals,["agent-completed"])
  assert.equal(events.at(-1)?.success,undefined)
  console.log("Installed Claude Agent foreground and cross-turn background completion passed")
} finally { await p.close() }
