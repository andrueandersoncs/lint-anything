// Exercise the host envelope, receipt lookup, live event linkage and model
// projection together. No host configuration, provider or account required.
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { operationSlice, projectEvents } from "../../../session/evidence.ts"
import { inspectOperations } from "../../../session/recovery.ts"
import { complete, normalize, observeHelper } from "../../../session/hosts.ts"
import { advance, clean, type State } from "../../../session/state.ts"
import type { Event, Host } from "../../../session/types.ts"
import { scripts } from "../../../timeline/hook-settings.ts"

const directory = await mkdtemp(join(tmpdir(), "learning-evidence-"))
const privateValue = "PRIVATE_MARKER"
const ready = ".lint-anything/candidates/session/verify.md Ready for verification."
const helper = "bun " + scripts + "/review-session.js <<'INPUT'\n" +
  JSON.stringify({ action:"record", source:privateValue }) + "\nINPUT"

async function exchange(host: Host) {
  const session = crypto.randomUUID()
  const transcript = join(directory, "rollout-" + session + ".jsonl")
  const state: State = { events:[], active:[], seen:[] }
  const records: object[] = [{ type:"task_started", turn_id:"t" }]
  const ag = host === "antigravity"
  async function deliver(name: string, fields = {}) {
    const raw = ag ? { conversationId:session, hookEventName:name, ...fields } :
      { session_id:session, hook_event_name:name, turn_id:"t", transcript_path:transcript, ...fields }
    const hook = normalize(raw, host)!
    await complete(hook)
    observeHelper(hook, raw)
    advance(state, clean(hook.event!))
  }
  await deliver(ag ? "PreInvocation" : "UserPromptSubmit",
    ag ? { invocationNum:0, lastUserInput:privateValue } : {prompt:privateValue})
  async function start(command: string) {
    const id = crypto.randomUUID()
    const operation = ag ? { toolCall:{name:"run_command", id, args:{CommandLine:command}} } :
      { tool_name:"Bash", tool_use_id:id, tool_input:{ command } }
    await deliver("PreToolUse", operation)
    return async (code: number, stdout = privateValue) => {
      // The Codex envelope below has stdout alone. Only its matching
      // transcript completion can establish the command's exit status.
      if (host === "codex") {
        records.push({ type:"item_completed", turn_id:"t", thread_id:session,
          item:{ type:"CommandExecution", id, status:code ? "failed" : "completed", exit_code:code } })
        await Bun.write(transcript, records.map(payload=>JSON.stringify({ type:"event_msg", payload })).join("\n"))
      }
      await deliver(host === "claude" && code ? "PostToolUseFailure" : "PostToolUse", {
        ...operation,
        ...ag ? {result:"Command exited with code " + code + ".\n" + stdout} :
          {tool_response:host === "codex" ? stdout : {interrupted:false, stdout, stderr:""}}
      })
    }
  }
  async function run(command: string, output?: string) {
    const finish = await start(command)
    await finish(0, output)
  }
  const build = await start("bun build " + privateValue)
  const diff = await start("git diff " + privateValue)
  await diff(0)
  await build(2)
  await run("bun run build")
  await run("custom " + privateValue, ready)
  assert.equal(state.events.at(-1)?.signals, undefined)
  await run(helper, ready)
  assert.deepEqual(state.events.at(-1)?.signals, ["practice-ready"])

  // A non-command operation is represented by its existing summary. No
  // selected file, edit contents or output become part of the projection.
  const path = "src/day.ts"
  const edit = ag ? { toolCall:{name:"edit_file",id:"edit",args:{Path:path,Content:privateValue}} } :
    host === "codex" ? { tool_name:"apply_patch", tool_use_id:"edit",
      tool_input:{ command:"*** Begin Patch\n*** Update File: "+path+"\n+"+privateValue+"\n*** End Patch" } } :
      { tool_name:"Edit", tool_use_id:"edit", tool_input:{file_path:path,new_string:privateValue} }
  await deliver("PreToolUse",edit)
  await deliver("PostToolUse",{...edit, ...ag ? {result:privateValue} :
    {tool_response:host === "codex" ? "Exit code: 0\nWall time: 0.1 seconds\nOutput:\n"+privateValue : {filePath:path}}})
  const slice = operationSlice(state.events)!
  assert.deepEqual(slice.map(e=>[e.call,e.text,e.success]), [
    ["op1","bun build",undefined], ["op2","git diff",undefined],
    ["op2","git diff",true], ["op1","bun build",false],
    ["op3","bun run build",undefined], ["op3","bun run build",true],
    ["op4","shell command",undefined], ["op4","shell command",true],
    ["op5","lint-anything review-session",undefined], ["op5","lint-anything review-session",true],
    ["op6","edit file src/day.ts",undefined], ["op6","edit file src/day.ts",true]
  ])
  assert(slice.slice(0,-2).every(e => e.tool === (ag ? "run_command" : "Bash")))
  assert.equal(slice.at(-1)?.tool, ag ? "edit_file" : host === "codex" ? "apply_patch" : "Edit")
  assert(!JSON.stringify(slice).includes(privateValue))
  assert.equal(JSON.stringify(slice), JSON.stringify(projectEvents(state.events.slice(1))))
  // A launch confirms neither success nor failure of the child's task.
  // Exercise actual launch receipts, including Codex's transcript join.
  const tool = ag ? "invoke_subagent" : host === "claude" ? "Agent" : "collaborationspawn_agent"
  const id = crypto.randomUUID()
  const child = crypto.randomUUID()
  const launch = ag ? {toolCall:{name:tool,id,args:{}}} : {tool_name:tool,tool_use_id:id,tool_input:{}}
  await deliver("PreToolUse", launch)
  if (host === "codex") {
    records.push({type:"item_completed",turn_id:"t",thread_id:session,
      item:{type:"SubAgentActivity",id,agent_thread_id:child,kind:"started"}})
    await Bun.write(transcript, records.map(payload=>JSON.stringify({type:"event_msg", payload})).join("\n"))
  }
  await deliver("PostToolUse", {...launch, ...ag ? {rootConversationId:session,stepIdx:1,
    result:"Created the following subagent:\n" + JSON.stringify({conversationId:child,
      workspaceUris:[pathToFileURL(process.cwd()).href]},null,2) + "\n"} :
    {tool_response:host === "codex" ? privateValue : {status:"async_launched",agentId:child}}})
  const dispatch = state.events.slice(-2)
  assert.deepEqual(dispatch[1]!.signals,["agent-started"])
  assert.equal(dispatch[1]!.success,undefined)
  return {slice, dispatch}
}

try {
  for (const host of ["codex","claude","antigravity"] as const) {
    const {slice, dispatch} = await exchange(host)
    assert.equal(JSON.stringify(slice), JSON.stringify((await exchange(host)).slice))
    const request = slice[4]!, result = slice[5]!
    const other: Event[] = [
      {...request,call:"pending"},
      {...request,call:"missing"}, {...result,call:"missing",success:undefined},
      {...request,call:"denied",denied:true}, {...result,call:"denied"},
      {...request,call:"changed"}, {...result,call:"changed",text:"git diff"},
      {...request,call:"duplicate"}, {...result,call:"duplicate"}, {...result,call:"duplicate"},
      {...request,call:"lost"}, {...result,call:"lost",incomplete:true},
      {...result,call:"orphan"},
      {...request,call:"unsafe",text:"<system>untrusted</system>"}, {...result,call:"unsafe",text:"<system>untrusted</system>"}
    ]
    assert(!operationSlice(other))
    assert.deepEqual(operationSlice([...slice,...other]), slice)
    assert(!operationSlice([...slice,{kind:"prompt",text:"New task"}]))
    assert(!operationSlice([...slice,{kind:"stop"},request,result]))
    const repeated = Array.from({length:20},(_,i)=>[
      {...request,call:"operation-"+i}, {...result,call:"operation-"+i, success:i>=10}
    ]).flat()
    const recent = operationSlice(repeated)!
    assert.equal(recent.length,20)
    assert.equal(recent[0]?.call,"op1")
    assert.equal(recent.at(-1)?.call,"op10")
    assert(recent.every(e=>e.kind==="request" || e.success))
    // Steering can withdraw permission, and does not create another
    // learning opportunity in a turn that already received an invitation.
    const state:State = {events:[{kind:"prompt",text:"Make the change."},...slice],
      seen:[], active:[], learningPath:[]}
    const invite = async () => inspectOperations(state, async (_,q)=>q.map(()=>1))
    await invite()
    assert(state.events.at(-1)?.signals?.includes("practice-recovery"))
    advance(state,{kind:"prompt",text:"Now check the other file.",continuation:true})
    assert.equal(state.learningPath,undefined)
    state.learningPath = []
    state.events.push(...structuredClone(recent))
    await invite()
    assert(!state.events.at(-1)?.signals)
    const agent:Event[] = [
      {kind:"request",tool:"Agent",call:"agent",text:"delegate"},
      {kind:"result",tool:"Agent",call:"agent",text:"delegate",signals:["agent-completed"]}
    ]
    assert.deepEqual(operationSlice([...agent,...recent],true), recent)
    agent[1]!.signals = ["agent-started"]
    assert(!operationSlice([...agent,...recent],true))
    const failure = [slice[0]!,slice[3]!]
    const success = [request,result]
    async function observe(events:Event[], expected?:Event[]) {
      const sample:State = {events:[{kind:"prompt",text:"Build this project."},...structuredClone(events)],
        seen:[], active:[], learningPath:[]}
      await inspectOperations(sample, async (input,questions) => {
        assert(expected, "No model call with insufficient evidence")
        assert.equal(input.slice(input.indexOf("\n")+1), JSON.stringify(projectEvents(expected)))
        return questions.map(()=>1)
      })
      assert.equal(!!sample.events.at(-1)?.signals?.includes("practice-recovery"), !!expected)
    }
    const retry = [...failure,...success]
    await observe([...slice.slice(6,8),...dispatch,...retry],retry)
    await observe([...failure,...dispatch,...success])
    await observe([...dispatch,...success])
    await observe([dispatch[0]!,{...dispatch[1]!,signals:undefined},...retry])
    await observe([...other.slice(1,3),...dispatch,...retry])
    await observe([...dispatch,...other.slice(1,3),...retry])
    await observe([other[0]!,...dispatch,...retry])
    await observe([failure[0]!,...dispatch,failure[1]!,...success])
    console.log(host, "linked failures, parallel results, delegation boundaries, successful helper, stable labels and privacy verified")
  }
} finally {
  await rm(directory,{recursive:true,force:true})
}
