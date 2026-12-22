// An assignment is an invoke_subagent launch in one parent turn. Completion
// is the subsequent system notice that the same child went idle with a reply.
// A reply alone cannot establish that its contents satisfy a project rule.
import assert from "node:assert/strict"
import { mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { pathToFileURL } from "node:url"
import { normalize, complete, recoverOutcomes } from "../../../session/hosts.ts"
import { clean, type State } from "../../../session/state.ts"
import { evidenceGaps } from "../../../session/engine.ts"
import { agentCompleted } from "../../../session/operations.ts"
import { hash } from "../../../session/rules.ts"
import { project } from "../hosts-project.ts"

const root = crypto.randomUUID(), child = crypto.randomUUID()
const prompt = "Ask a subagent to report the word apple."
const dir = await mkdtemp(join(tmpdir(),"ag-replay-"))
const base = {conversationId:root,rootConversationId:root,cwd:process.cwd(),lastUserInput:prompt}
const hook = (name:string, data:object) => normalize({...base,hookEventName:name,...data},"antigravity")
const call = {stepIdx:2,toolCall:{id:"one",name:"invoke_subagent",args:{TypeName:"self"}}}
function receipt(id:string,path=base.cwd) {
  return "Created the following subagent:\n"+
    JSON.stringify({conversationId:id,workspaceUris:[pathToFileURL(path).href]},null,2)+"\n"
}
const dispatch = hook("PostToolUse",{...call,result:receipt(child)})!
assert.deepEqual(dispatch.assignment,{step:2,id:hash(child)})
assert.equal(dispatch.event!.success,undefined)
assert.deepEqual(dispatch.event!.signals,["agent-started"])
assert.equal(hook("PostToolUse",{...call,result:receipt(child),conversationId:child}),undefined)
for (const invalid of [{result:receipt(root)},{result:receipt(child,dir)},{result:"success"},
  {result:receipt(child),stepIdx:-1},{result:receipt(child),error:"failed"},
  {result:receipt(child),toolCall:{...call.toolCall,name:"send_message"}}])
  assert.equal(hook("PostToolUse",{...call,...invalid})?.assignment,undefined)

const ending = {terminationReason:"NO_TOOL_CALL",fullyIdle:true}
assert.equal(hook("Stop",{...ending,fullyIdle:false}),undefined)
for (const terminationReason of ["USER_CANCELED","ERROR","MAX_INVOCATIONS"])
  assert(hook("Stop",{...ending,terminationReason})?.canceled)
const user = {source:"USER_EXPLICIT",type:"USER_INPUT",step_index:0,status:"DONE",
  created_at:"2026-12-22T12:00:00Z",content:"<USER_REQUEST>\n"+prompt+"\n</USER_REQUEST>"}
const reply = {source:"MODEL",type:"PLANNER_RESPONSE",step_index:5,status:"DONE",content:"final"}
const notice = {source:"SYSTEM",type:"SYSTEM_MESSAGE",step_index:4,status:"DONE",
  content:"The following is a <SYSTEM_MESSAGE> supplied by the system.\n\n<SYSTEM_MESSAGE>\n"+
    "[Message] timestamp=2026-12-22T12:00:03Z sender=system priority=MESSAGE_PRIORITY_HIGH content=Subagent "+
    child+" has gone idle. This was the subagent's most recent response: apple\n</SYSTEM_MESSAGE>"}
const variants:[string,object[],boolean][] = [
  ["same child",[notice],true],
  ["long turn",[{type:"GENERIC",step_index:3,content:"例".repeat(100_000)},notice],true],
  ["no child receipt",[],false],
  ["unrelated child",[{...notice,content:notice.content.replace(child,crypto.randomUUID())}],false],
  ["duplicate notice",[notice,notice],false],
  ["before assignment",[{...notice,step_index:1}],false],
  ["prior human request",[notice,user],false],
  ["quoted notice",[{...notice,source:"MODEL",type:"PLANNER_RESPONSE"}],false],
  ["peer message",[{...notice,content:notice.content.replace("sender=system","sender=peer")}],false],
  ["no response",[{...notice,content:notice.content.split("response:")[0]}],false],
  ["failed notice",[{...notice,status:"ERROR"}],false]
]
try {
  for (const file of ["transcript_full","transcript"]) {
    const transcriptPath = join(dir,"brain",root,".system_generated","logs",file+".jsonl")
    const write = (...rows:object[])=>Bun.write(transcriptPath,[user,...rows].map(row=>JSON.stringify(row)).join("\n"))
    await write()
    const initial = hook("PreInvocation",{transcriptPath,invocationNum:0,initialNumSteps:1})!
    await complete(initial)
    assert.equal(initial.promptStamp,hash(user.created_at))
    assert(!initial.resume)
    await write({...reply,step_index:3})
    const wake = hook("PreInvocation",{transcriptPath,invocationNum:0,initialNumSteps:4})!
    await complete(wake)
    assert(wake.resume && !wake.event)
    for (const [name,rows,expected] of variants) {
      await write(...rows,reply)
      const final = hook("Stop",{...ending,transcriptPath})!
      await complete(final)
      const events = [initial.event!,hook("PreToolUse",call)!.event!,dispatch.event!,final.event!].map(clean)
      const state:State = {events,seen:[],active:[],history:{stamp:initial.promptStamp},
        agentAssignments:{[events[2]!.call!]:dispatch.assignment!}}
      assert(!agentCompleted(events[2]!,events))
      await recoverOutcomes(final,state)
      assert.equal(agentCompleted(events[2]!,events),expected,name)
      assert.equal(evidenceGaps(events).result,!expected,name)
      assert(!JSON.stringify(events).includes(child))
      assert.equal(events[3]!.text,"final")
      if (expected) {
        const retry = clean(final.event!)
        state.events.push(retry)
        await recoverOutcomes(final,state)
        assert(!retry.agentCompletions)
      }
    }
  }
} finally { await rm(dir,{recursive:true,force:true}) }
console.log("Antigravity replay verified",variants.length*2,"source, ordering and identity cases")

// Exercise the installed CLI separately from the deterministic wire fixtures.
// The coding model and decision model are scripted on loopback in a fresh
// HOME, agent configuration, Git project and packaged installation.
if (Bun.argv.includes("--cli")) {
  const binary = Bun.which("agy")
  assert(binary,"Install Antigravity CLI to run --cli")
  for (const [mode,count] of [["inherit",1],["inherit",2],["branch",1],["share",1]] as const) {
    let issued = false, children = 0
    const p = await project("antigravity",(route,body)=>{
      if (!route.endsWith(":streamGenerateContent")) return Response.json({})
      const history = JSON.stringify(body.contents)
      const parent = history.includes(prompt)
      if (!parent) children++
      const parts = !issued && parent ? ["apple","orange"].slice(0,count).map(fruit=>({
        functionCall:{name:"invoke_subagent",args:{TypeName:"self",Role:"Fruit Reader",Workspace:mode,Prompt:"Say "+fruit+"."}}
      })) : [{text:!parent ? "apple" : history.includes("has gone idle.") ? "final" : "waiting"}]
      issued ||= parent
      return new Response("data: "+JSON.stringify({
        candidates:[{index:0,content:{role:"model",parts},finishReason:"STOP"}],
        usageMetadata:{promptTokenCount:20,candidatesTokenCount:3,totalTokenCount:23}
      })+"\n\n",{headers:{"Content-Type":"text/event-stream"}})
    })
    try {
      if (mode !== "inherit") await p.run(["git","-c","user.name=Fixture","-c","user.email=fixture@example.org",
        "commit","--allow-empty","-q","-m","Temporary worktree base"])
      await p.setup()
      const version = await p.run([binary,"--version"])
      await Bun.write(join(p.home,".gemini","antigravity-cli","settings.json"),JSON.stringify({
        modelProvider:"gemini",trustedWorkspaces:[p.cwd]
      }))
      await p.run([binary,"--mode","accept-edits","--print-timeout","15s","-p",prompt])
      const events = p.prefixes.at(-1)!
      assert.equal(children,count)
      assert.equal(events.filter(e=>e.kind==="prompt").length,1)
      assert.equal(events.filter(e=>e.kind==="stop").length,1)
      assert.equal(events.at(-1)?.text,"final")
      const assignments = events.filter(e=>e.kind==="result" && e.tool==="invoke_subagent")
      assert.equal(assignments.length,count)
      for (const dispatch of assignments) {
        assert.equal(dispatch.success,undefined)
        assert(!agentCompleted(dispatch,events.slice(0,-1)))
        assert(agentCompleted(dispatch,events))
      }
      assert.deepEqual(evidenceGaps(events),{broken:false,pending:false,result:false,reply:false})
      console.log({version,mode,assignments:count,linked:events.at(-1)?.agentCompletions?.length})
    } finally { await p.close() }
  }
}
