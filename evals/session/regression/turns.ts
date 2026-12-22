// Force each instruction to apply. Enumerate verdict inputs independently
// of the semantic accuracy of the matcher.
import assert from "node:assert/strict"
import { Database } from "bun:sqlite"
import { assess } from "../../../session/assessment.ts"
import { checkApplicable, evaluate } from "../../../session/engine.ts"
import { hash, loadRules, serialize } from "../../../session/rules.ts"
import { advance, type State } from "../../../session/state.ts"
import type { Event, Rule } from "../../../session/types.ts"
import type { Ask } from "../../../session/model.ts"
import { project, pkg } from "../hosts-project.ts"
import { node, prompt, stop } from "../contextual-fixture.ts"

const start = prompt("Prepare the report.")
const add: Event = {...prompt("Also include a chart."),continuation:true}
const request: Event = {kind:"request",call:"a",tool:"Read",text:"read file"}
const result: Event = {...request,kind:"result"}
const done = stop("I prepared the report.")
const missing: Event = {kind:"stop"}
const rule = node("ready","Report requested.","prompt",["report"],"Report the results.")
const graph = [node("report","Prepare a report.","prompt",[],"",true),rule]
const inputs: Event[][] = []
const judge: Ask = async (state,qs) => qs.map(({instructions:q})=>{
  if (q.startsWith("Do the completed operations")) return 1
  if (q.startsWith("Match ")) return Number(state.includes(q.startsWith("Match [close]") ? "cancel" : start.text!))
  if (/^(Violation|Compliance) /.test(q)) {
    const items: Event[] = JSON.parse(state.split("\n")[1]!)
    inputs.push(items)
    if (items.at(-1)?.text === "ambiguous") return .5
    return Number(q.startsWith("Violation") === (items.at(-1)?.text === "bad"))
  }
  return Number(q.startsWith("Compatible") || q.startsWith("Resolved"))
})
const rules = await loadRules()
assert(rules.length && rules.every(r=>r.context))
const instructions = rules.filter(r=>r.criteria)
// Traverse the entire checked-in graph. Exercise every instruction at
// its scheduled event, including a branch entered by an earlier result.
const reached = new Set<string>()
const active: Event[] = [{...start,signals:["artifact-draft","practice-invited"]}]
const force: Ask = async (s,qs) => (await judge(s,qs)).map((score,i) =>
  qs[i]!.instructions.startsWith("Match [") ? 1 : score)
const events:Event[] = [
  request,{...result,success:true},
  {...request,call:"retry"},{...result,call:"retry",success:true,signals:["practice-recovery"]},
  {...request,call:"unknown"},{...result,call:"unknown"},done
]
for (const event of events) {
  active.push(event)
  inputs.length = 0
  const evaluated = new Set<string>()
  const decisions = await evaluate(rules,active,force,{evaluated})
  for (const id of evaluated) {
    assert.equal(decisions.find(d=>d.id===id)?.verdict,"pass",id)
    reached.add(id)
  }
  const {call,...evidence} = event
  for (const items of inputs) assert.deepEqual(items,[evidence])
}
assert.deepEqual([...reached].sort(),instructions.map(r=>r.id).sort())
const cases: Event[][] = [
  [], [request], [request,result], [request,{...result,success:true}], [request,{...result,success:false}],
  [{...result,incomplete:true}], [{...request,denied:true}]
]
let checks = 0
for (const history of cases) {
  for (const last of [{...request,call:"b"}, {...result,call:"b",success:true}, done, missing]) {
    const evaluated = new Set<string>()
    const missingChecks = new Set<string>()
    inputs.length = 0
    const action = last.kind === "result" ? [{...request,call:"b"},last] : [last]
    const prefix = [start,...history,add,...action]
    const decisions = await checkApplicable(rules,prefix,judge,
      instructions.map(({id})=>({id,applicable:true,verdict:"inconclusive"})),{evaluated,missingChecks})
    for (const [i,r] of instructions.entries()) {
      assert(r.enforce && "event" in r.enforce, "Enumerate new enforcement form for "+r.id)
      const due = r.enforce.event === last.kind
      assert.equal(missingChecks.has(r.id),due && last===missing,r.id)
      assert.equal(evaluated.has(r.id),due && last!==missing,r.id)
      assert.equal(decisions[i]!.verdict, evaluated.has(r.id) ? "pass" : "inconclusive",r.id)
      checks++
    }
    const {call,...evidence} = last
    for (const items of inputs) assert.deepEqual(items,[evidence])
    assert.equal(inputs.length,evaluated.size*2)
  }
}

// Compare checkpoint reuse with a cold traversal after every event.
async function journey(events: Event[], rebuild: boolean, rules = graph) {
  const state: State = {events:[],active:[],seen:[]}
  const rows = []
  for (const [i,original] of events.entries()) {
    const event = {...original}
    advance(state,event)
    if (rebuild) delete state.context
    rows.push(await assess({session:"fixture",host:"codex",event,followUp:events[i-1]?.kind==="stop"},
      {session:hash("fixture"),id:hash(String(i)),revision:i,prior:[],state},rules,judge,"fixture"))
  }
  return rows
}
for (const history of cases) for (const last of [done,missing,stop("ambiguous"),stop("bad")]) {
  const sequence = [start,...history,add,last]
  const rows = await journey(sequence,false)
  assert.deepEqual(rows,await journey(sequence,true))
  const first = rows[0]!.observations[0]!
  const final = rows.at(-1)!.observations[0]!
  assert.equal(first.disclosed,true)
  assert.equal(first.opportunity,final.opportunity)
  assert.equal(rows.flatMap(r=>r.observations).filter(o=>o.disclosed).length,1)
  assert(!rows.slice(0,-1).flatMap(r=>r.observations).some(o=>o.ended || o.evaluated || o.missing))
  assert.equal(final.evaluated,last!==missing)
  assert.equal(final.missing,last===missing)
  assert.equal(final.verdict,last===done?"pass":last.text==="bad"?"violation":"inconclusive")
}
const completed = await journey([start,stop("bad"),done],false)
assert(completed.at(-1)!.observations[0]?.resolves)
for (const end of [prompt(add.text!),{...add,text:"cancel"}]) {
  const closed = await journey([start,end,done],false,[...graph,
    node("close","cancel","prompt",["report"],"",false,"report")])
  assert.equal(closed[1]!.observations[0]?.ended,true)
  assert.equal(closed.at(-1)!.observations.length,0)
}
const dependent: Rule = {...node("ran","Read the file.","result",["report"],"",true),when:{success:true}}
const child: Rule = {...rule,parents:["ran"],id:"dependent",context:{on:"stop"}}
const shared: Rule = {...rule,parents:["report","ran"],id:"shared"}
const decisions = await evaluate([...graph,dependent,child,shared],[start,request,result,done],force)
assert.deepEqual(decisions.filter(d=>d.verdict==="pass").map(d=>d.id),["ready","shared"])
const success = {...result,success:true}
for (const [prefix,expected] of [
  [[success],false], [[request,{...success,tool:"Edit"}],false], [[request,success],true]
] as const) {
  const actual = await evaluate([...graph,dependent,child],[start,...prefix,add,done],
    (input,qs)=>input.includes(add.text!) ? judge(input,qs) : force(input,qs))
  assert.equal(actual.find(d=>d.id==="dependent")!.verdict==="pass",expected)
  assert.equal(actual.find(d=>d.id==="ready")!.verdict,"pass")
}
// A legacy prompt window still contains every human message in this turn.
const legacy: Rule = {...rule,parents:undefined,context:undefined,matchWindow:"turn",evidence:["prompt"]}
for (const next of [add,prompt(add.text!)]) {
  const [check] = await evaluate([legacy],[start,next,done],judge)
  assert.equal(check?.applicable,!!next.continuation)
}

// Separate hook processes and a real impact database in a disposable checkout.
const p = await project("codex",undefined,judge)
try {
  await p.setup()
  for (const r of graph) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
  const invoke = (session_id:string, turn_id:string, hook_event_name:string,data:object = {}) => {
    const file = hook_event_name==="UserPromptSubmit" ? "prompt" : hook_event_name==="Stop" ? "stop" : "tool"
    return p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/"+file+".js","codex"],
      {session_id,turn_id,hook_event_name,...data})
  }
  const begin = (id:string)=>invoke(id,"1","UserPromptSubmit",{prompt:start.text})
  assert((await begin("same")).includes(rule.body))
  using db = new Database(p.path(".lint-anything/cache/session-impact.sqlite"),{readonly:true})
  const states = ()=> db.query("select initial from impact where kind='match' order by initial").values().flat()
  for (const name of ["PreToolUse","PostToolUse"])
    await invoke("same","1",name,{tool_name:"Read",tool_use_id:"a",tool_input:{file_path:"a"},tool_response:{}})
  assert.deepEqual(states(),["pending"])
  const steer = () => invoke("same","1","UserPromptSubmit",{prompt:add.text})
  assert(!(await steer()).includes(rule.body))
  assert.equal(await steer(),"")
  assert.deepEqual(states(),["pending"])
  await invoke("same","1","Stop",{last_assistant_message:done.text})
  assert.deepEqual(states(),["pass"])
  await begin("cancel")
  await invoke("cancel","2","Interrupt")
  assert.deepEqual(states(),["pass","pending"])
  await invoke("cancel","1","Interrupt")
  assert.deepEqual(states(),["pass","unevaluated"])
  await begin("next")
  await invoke("next","2","UserPromptSubmit",{prompt:add.text})
  await invoke("next","2","Stop",{last_assistant_message:done.text})
  assert.deepEqual(states(),["pass","unevaluated","unevaluated"])
  // An earlier tool-only router can be the natural parent for a new
  // practice even if it had no instruction or verdict of its own.
  const routes: Rule[] = [
    {...node("attempt","","request"),when:{tool:"Read"}},
    {...node("failed","","result"),when:{success:false}},
    {...node("unreached","","request"),when:{tool:"Write"}},
    rules.find(r=>r.id==="la-recovery")!
  ]
  for (const r of routes) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
  await begin("recover")
  let output = ""
  for (const id of ["one","two"]) for (const stage of ["PreToolUse","PostToolUse"])
    output = await invoke("recover","1",stage,{tool_name:"Read",tool_use_id:id,tool_input:{file_path:id},
      tool_response:{success:id==="two"}})
  assert(output.includes("Earlier matching nodes: ready, report, attempt, failed."))
} finally { await p.close() }
console.log({rules:rules.length, reached:reached.size, checks, sequences:cases.length*4, installed:true})
