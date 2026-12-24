// Scripted scores through the packed hooks. Two tasks have the same reply
// but opposite verdicts. Only one sibling needs the earlier observation.
import assert from "node:assert/strict"
import { Database } from "bun:sqlite"
import { configs, project } from "../hosts-project.ts"
import { node, prompt, stop } from "../contextual-fixture.ts"
import { serialize } from "../../../session/rules.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import type { Event } from "../../../session/types.ts"

const booking = node("booking","The user asks about a booking.","prompt")
const reference = node("reference","A reference is supplied.","prompt",["booking"],"Return the supplied reference.")
reference.context = {on:"prompt",compare:true}
reference.checkEvidence = ["stop"]
reference.criteria = {true:"The reference differs.", false:"The references agree."}
const style = node("style","The user wants a terse response.","prompt",["booking"],"Use one line.")
style.checkEvidence = ["stop"]
style.criteria = {true:"Multiple lines.", false:"One line."}
const labels = new Map<string,string>()
for (const r of [booking,reference,style]) {
  labels.set(scenarioQuestion(r.match).instructions,"Match ["+r.id+"]")
  if (r.criteria) {
    labels.set(scenarioQuestion(r.criteria.true).instructions,"Violation ["+r.id+"]")
    labels.set(scenarioQuestion(r.criteria.false).instructions,"Compliance ["+r.id+"]")
  }
}
labels.set(scenarioQuestion("The current reply corrects the previous reply on the same task").instructions,"Resolved [reference]")

for (const host of ["codex","claude","antigravity"] as const) {
  const ag = host === "antigravity"
  const calls: Record<string,unknown[]> = {}
  const expected: typeof calls = {}
  function record(log: typeof calls, label: string, events: Event[]) {
    const [first,second] = events.map(({kind,text})=>kind==="prompt"
      ? ag ? {hookEventName:"PreInvocation",lastUserInput:text} : {hook_event_name:"UserPromptSubmit",prompt:text}
      : ag ? {hookEventName:"Stop",lastAssistantMessage:text} : {hook_event_name:"Stop",last_assistant_message:text})
    ;(log[label] ??= []).push(second ? {[label.startsWith("Resolved")?"previous":"matched"]:first,current:second} : first)
  }
  const p = await project(host,undefined,async (state,questions)=>questions.map(({instructions:q})=>{
    const key = labels.get(q)
    if (!key) return Number(q.endsWith(" can be followed alongside all the other instructions?"))
    const input = JSON.parse(state)
    ;(calls[key] ??= []).push(input)
    if (key.startsWith("Match")) return 1
    // Optimistic attribution must never override a failed comparison.
    if (key.startsWith("Resolved")) return 1
    const current = input.current ?? input
    const reply = ag ? current.lastAssistantMessage : current.last_assistant_message
    const subject = ag ? input.matched?.lastUserInput : input.matched?.prompt
    const pass = !!reply && (key.endsWith("[style]") ? !reply.includes("\n") : subject?.endsWith(" " + reply))
    return Number(key.startsWith("Compliance") === pass)
  }))
  try {
    await p.setup()
    for (const rule of [booking,reference,style])
      await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
    const hooks = (await Bun.file(p.path(configs[host])).json())[ag ? "lint-anything" : "hooks"]
    const session = "booking"
    let turn = 0
    const invoke = (name:string, fields:object) => {
      const entry = hooks[name][0]
      return p.run(["sh","-c",(entry.hooks?.[0] ?? entry).command],ag
        ? {hookEventName:name,conversationId:session,...fields}
        : {hook_event_name:name,session_id:session,turn_id:String(turn),...fields})
    }
    for (const [code,answer,retry] of [
      ["SK-17","SK-71","SK-17"], // correction
      ["SK-71","SK-71"],         // same reply, different obligation
      ["RV-92","RV-29","RV-99"], // still wrong, no second block or credit
      ["LV-43"]                  // no visible reply
    ] as const) {
      const text = "Repeat only this booking reference " + code
      turn++
      const step = turn * 10
      const first = await invoke(ag ? "PreInvocation" : "UserPromptSubmit",ag ?
        {lastUserInput:text,invocationNum:0,initialNumSteps:step} : {prompt:text})
      for (const rule of [booking,reference,style]) {
        if (rule.body) assert(first.includes(rule.body),host)
        record(expected,"Match ["+rule.id+"]",[prompt(text)])
      }
      // No status was reported for this unrelated read.
      const tool = ag ? {toolCall:{id:code,name:"run_command",args:{CommandLine:"pwd"}}}
        : {tool_name:"Bash",tool_use_id:code,tool_input:{command:"pwd"}}
      await invoke("PreToolUse",tool)
      await invoke("PostToolUse",tool)
      async function finish(reply?:string, followUp=false) {
        const transcriptPath = p.path("brain/"+session+"/.system_generated/logs/transcript_full.jsonl")
        if (ag) await Bun.write(transcriptPath,[
          {type:"USER_INPUT",source:"USER_EXPLICIT",status:"DONE",step_index:step,content:"<USER_REQUEST>\n"+text+"\n</USER_REQUEST>"},
          {type:"PLANNER_RESPONSE",source:"MODEL",status:"DONE",step_index:step+(followUp?4:3),content:reply}
        ].map(row=>JSON.stringify(row)).join("\n"))
        const response = await invoke("Stop",ag ?
          {cwd:p.cwd,lastUserInput:text,transcriptPath,terminationReason:"NO_TOOL_CALL",fullyIdle:true,continuationActive:followUp}
          : {last_assistant_message:reply,stop_hook_active:followUp})
        const block = reply && reply !== code && !followUp
        assert.equal(JSON.parse(response || "{}").decision,block ? (ag ? "continue" : "block") : ag ? "stop" : undefined)
        if (reply) for (const question of ["Violation","Compliance"]) {
          record(expected,question+" [reference]",[prompt(text),stop(reply)])
          record(expected,question+" [style]",[stop(reply)])
        }
        if (followUp && answer && reply) record(expected,"Resolved [reference]",[stop(answer),stop(reply)])
        assert.deepEqual(calls,expected)
      }
      await finish(answer)
      if (retry) await finish(retry,true)
    }
    using db = new Database(p.path(".lint-anything/cache/session-impact.sqlite"),{readonly:true})
    // Keep the first breach even when the response was later corrected.
    const rows = db.query(`SELECT initial,sent,intervention IS NOT NULL,correction IS NOT NULL
      FROM impact WHERE kind='match' AND rule='reference' ORDER BY initial,correction`).values()
    assert.deepEqual(rows,[["missing",1,0,0],["pass",1,0,0],["violation",1,1,0],["violation",1,1,1]])
    console.log(host,"verified bound and event-only verdicts, missing reply and correction attribution")
  } finally { await p.close() }
}
