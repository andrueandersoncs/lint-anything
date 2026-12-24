// Install the packed Codex hooks and answer their real requests on loopback.
// Only these synthetic scenario / event pairs score yes. Local trace labels
// identify the match calls after the hook runs. The endpoint never sees them.
import assert from "node:assert/strict"
import { project, pkg } from "../../hosts-project.ts"
import { scenarioQuestion } from "../../../../session/scenario.ts"
import { hash, serialize } from "../../../../session/rules.ts"
import type { Rule } from "../../../../session/types.ts"
import type { TraceEvent } from "../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../src/model-trace.ts"

export const log = Bun.argv.includes("--requests") ? console.error : console.log
export const linked = (question:string) => "<send_user_message_question_reply>" +
  JSON.stringify([{question,answer:"Yes.",questionItemId:"one"}]) + "</send_user_message_question_reply>"

export function matchCalls(event:TraceEvent) {
  return (event.steps.filter(step=>step.kind==="model") as unknown as ModelTrace[])
    .filter(step=>step.questions[0]?.label?.startsWith("Match ["))
}

export async function installed(rules:Rule[], labels:[string,string[]][]) {
  const question = (text:string) => scenarioQuestion(text).instructions
  const cases = new Map(labels.map(([scenario,values])=>[question(scenario),values]))
  const matches = new Set(rules.filter(r=>r.match && r.match!=="_").map(r=>question(r.match)))
  const calls:string[] = []
  const p = await project("codex",undefined,async (state,qs)=>{
    const fields = JSON.parse(state)
    const text = fields.prompt ?? fields.last_assistant_message ?? fields.tool_input
    if (qs.some(q=>matches.has(q.instructions))) {
      assert(qs.every(q=>matches.has(q.instructions)))
      assert.deepEqual(fields,fields.prompt !== undefined ?
        {hook_event_name:"UserPromptSubmit",prompt:text} : {hook_event_name:"Stop",last_assistant_message:text})
      for (const q of qs) assert.deepEqual(q,{type:"noul",instructions:q.instructions})
      calls.push(JSON.stringify([state,qs.map(q=>q.instructions)]))
    }
    return qs.map(q=>cases.get(q.instructions)?.includes(text) ? .99 : .01)
  })
  const trace = (code:string) => p.run([process.execPath,"--no-env-file","-e",
    `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";${code}`])
  try {
    await p.setup()
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    for (const r of rules) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
    const {hooks} = await Bun.file(p.path(".codex/hooks.json")).json()
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    const invoke = (session_id:string,turn:number,hook_event_name:string,fields:object) =>
      p.run(["sh","-c",hooks[hook_event_name][0].hooks[0].command],
        {session_id,turn_id:"turn-"+turn,hook_event_name,...fields})
    async function read(id:string,arm:string) {
      const events:TraceEvent[] = JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${hash("codex:"+id)}")))`))
      const traced = events.flatMap(matchCalls).map(m=>JSON.stringify([m.state,m.questions.map(q=>q.instructions)]))
      assert.deepEqual(calls.splice(0).sort(),traced.sort(),id+" trace differs from received match calls")
      assert(events.every(e=>!e.incomplete && !e.skipped && !e.blocked),id)
      for (const [index,event] of events.entries()) for (const call of matchCalls(event)) {
        for (const provider of call.providers) for (const {payload,digest} of provider.requests) {
          assert(payload)
          assert.equal(Bun.SHA256.hash(JSON.stringify(payload),"hex"),digest)
          if (Bun.argv.includes("--requests")) console.log(JSON.stringify({arm,id,event:index+1,digest,payload}))
        }
      }
      return events
    }
    return {invoke,read,close:p.close,home:p.home,cwd:p.cwd}
  } catch (e) {await p.close(); throw e}
}
