// Compare two different incoming edges of ONE agreement node. Hold the
// complete local question, including ID and peers, and the answer fixed.
// Run after building and packing. --live uses the configured decision model.
import assert from "node:assert/strict"
import { hash, serialize } from "../../../../session/rules.ts"
import type { ModelTrace } from "../../../../src/model-trace.ts"
import type { TraceEvent } from "../../../../timeline/trace-types.ts"
import { node } from "../../contextual-fixture.ts"
import { project, pkg } from "../../hosts-project.ts"
import { model, url } from "../../incremental-plan.ts"

const live = Bun.argv.includes("--live")
const approve = "May I implement the proposed guide as written?"
const revise = "Should I revise the proposed guide first?"
const other = "Would you like me to explain the timeout?"
const rules = [
  node("approve","The agent asks for approval to implement the proposed guide.","question"),
  node("revise","The agent asks whether to revise the proposed guide first.","question"),
  node("agree","The user agrees.","prompt",["approve","revise"],"Follow the confirmed choice.")
]
const p = await project("codex",undefined,async (state,qs)=>qs.map(({instructions})=>{
  if (instructions.startsWith("Match [approve]")) return state.includes(approve) ? .99 : .01
  if (instructions.startsWith("Match [revise]")) return state.includes(revise) ? .99 : .01
  return instructions.startsWith("Match [agree]") || instructions.startsWith("Compatible") ? .99 : .01
}))
try {
  await p.setup()
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  for (const rule of rules) await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
  const {hooks} = await Bun.file(p.path(".codex/hooks.json")).json()
  const trace = (code:string) => p.run([process.execPath,"--no-env-file","-e",
    `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";${code}`])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  if (live) {
    assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url &&
      process.env.LINT_ANYTHING_API_KEY && !process.env.LINT_ANYTHING_SECONDARY_MODEL)
    Object.assign(p.env,{HTTPS_PROXY:process.env.HTTPS_PROXY ?? "", LINT_ANYTHING_MODEL:model,
      LINT_ANYTHING_ENDPOINT:url,LINT_ANYTHING_API_KEY:process.env.LINT_ANYTHING_API_KEY})
  }
  async function trial(session_id:string, questions:string[]) {
    const invoke = (turn:number, hook_event_name:string, fields:object) =>
      p.run(["sh","-c",hooks[hook_event_name][0].hooks[0].command],
        {session_id,turn_id:"turn-"+turn,hook_event_name,...fields})
    // Start a real turn before the first Stop. The reply's link can select
    // the observed question, but cannot establish the parent by itself.
    await invoke(0,"UserPromptSubmit",{prompt:"Ask me before making changes."})
    for (const [i,question] of questions.entries()) {
      await invoke(i,"Stop",{last_assistant_message:question})
      const prompt = "<send_user_message_question_reply>"+
        JSON.stringify([{question,answer:"Yes.",questionItemId:"one"}])+"</send_user_message_question_reply>"
      const text = await invoke(i+1,"UserPromptSubmit",{prompt})
      assert.equal(text.includes("Follow the confirmed choice."),question!==other)
    }
    const events:TraceEvent[] = JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${hash("codex:"+session_id)}")))`))
    assert.deepEqual(events.map(e=>e.kind),["prompt",...questions.flatMap(()=>["stop","prompt"])])
    assert(events.every(e=>!e.incomplete && !e.skipped))
    const matches = (e:TraceEvent) => (e.steps.filter(s=>s.kind==="model") as unknown as ModelTrace[])
      .filter(s=>s.questions.some(q=>q.instructions.startsWith("Match [")))
    return questions.map((question,i)=>{
      const stop = events[2*i+1]!, event = events[2*i+2]!
      const parent = stop.graph!.filter(n=>n.id!=="agree" && n.applicable).map(n=>n.id)
      assert.deepEqual(parent,question===approve ? ["approve"] : question===revise ? ["revise"] : [])
      const offers = matches(stop)
      assert(offers.length)
      for (const call of offers)
        assert.deepEqual(JSON.parse(call.state.split("\n")[1]!),[{kind:"stop",text:question}])
      const child = event.graph!.find(n=>n.id==="agree")!
      const calls = matches(event)
      assert.equal(calls.length,i===0 ? 1 : 0)
      const call = calls[0]
      if (call) {
        assert.equal(call.questions.length,1)
        assert(call.questions[0]!.instructions.startsWith("Match [agree]"))
        assert.deepEqual(JSON.parse(call.state.split("\n")[1]!),[{kind:"prompt",text:"Yes."}])
      }
      return {parent:parent[0]??"none",source:child.source,score:child.score,batch:child.promptBatch,
        request:call?.providers[0]?.requests[0]?.digest}
    })
  }
  const rows = [...await trial("approval-first",[approve,revise,other]),...await trial("revision-first",[revise,approve,other])]
  console.table(rows.map(({parent,source,score})=>({parent,source,score})))
  const first = rows[0], second = rows[3]
  assert(first?.request && second?.request && first.request===second.request)
  for (const start of [0,3]) {
    const [cold,warm,closed] = rows.slice(start,start+3)
    assert(cold?.batch && cold.batch===first.batch && cold.batch===warm?.batch)
    assert.equal(cold.source,"asked")
    assert.equal(warm.source,"reused")
    assert.equal(warm.score,cold.score)
    assert.equal(closed?.source,"pruned")
  }
  console.log(live ? model : "fixture","identical provider requests across paths",first.request.slice(0,12))
} finally { await p.close() }
