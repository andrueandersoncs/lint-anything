// Force each instruction to apply. Enumerate verdict inputs independently
// of the semantic accuracy of the matcher.
import assert from "node:assert/strict"
import { Database } from "bun:sqlite"
import { assess } from "../../../session/assessment.ts"
import { check } from "../../../session/detector.ts"
import { checkApplicable, evaluate } from "../../../session/engine.ts"
import { optimize, quietReport, reviewDraft, timely } from "../../../session/replay.ts"
import { hash, loadRules, serialize } from "../../../session/rules.ts"
import { eventContent, scenarioQuestion } from "../../../session/scenario.ts"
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
// In-memory tests can inspect local labels. The installed provider sees
// only factual questions and host JSON. Identify its two scripted rules
// from their exact scenarios.
const installed = new Map<string,string>()
for (const r of graph) {
  installed.set(scenarioQuestion(r.match).instructions,"Match ["+r.id+"]")
  if (r.criteria) {
    installed.set(scenarioQuestion(r.criteria.true).instructions,"Violation ["+r.id+"]")
    installed.set(scenarioQuestion(r.criteria.false).instructions,"Compliance ["+r.id+"]")
  }
}
const inputs: { id:string; items:ReturnType<typeof eventContent>[] }[] = []
const judge: Ask = async (state,qs) => qs.map(({instructions,label})=>{
  if (instructions===check("recovery","uncertain").instructions ||
      instructions.endsWith(" can be followed alongside all the other instructions?")) return 1
  const q = label ?? installed.get(instructions) ?? ""
  const input = JSON.parse(state)
  if (q.startsWith("Match ")) return Number((input.prompt ?? input.lastUserInput) === (q.startsWith("Match [close]") ? "cancel" : start.text!))
  if (/^(Violation|Compliance) /.test(q)) {
    const items = input.matched ? [input.matched,input.current] : [input]
    inputs.push({id:q.split("[")[1]!.split("]")[0]!, items})
    const reply = items.at(-1)?.last_assistant_message ?? items.at(-1)?.lastAssistantMessage
    if (reply === "ambiguous") return .5
    return Number(q.startsWith("Violation") === (reply === "bad"))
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
const force: Ask = async (s,qs) => (await judge(s,qs)).map((score,i) => {
  const q = qs[i]!.label ?? ""
  if (q.startsWith("Guard [")) {
    // A local question can be the entry guard itself. Its evidence must
    // still contain just the prompt, even when judging a later reply.
    assert.deepEqual(JSON.parse(s),eventContent(active[0]!))
    return 1
  }
  return q.startsWith("Match [") ? 1 : score
})
const events:Event[] = [
  request,{...result,success:true},
  {...request,call:"retry"},{...result,call:"retry",success:true,signals:["practice-recovery"]},
  {...request,call:"unknown"},{...result,call:"unknown"},done
]
// Matching every explicit branch closes its local default. Exercise
// both choices without teaching the mock any rule names or wordings.
const alternatives = new Set(rules.filter(r=>r.match==="_").flatMap(fallback=>
  rules.filter(r=>r.match!=="_" && r.context?.on===fallback.context!.on &&
    r.parents?.includes(fallback.parents![0]!)).map(r=>r.id)))
const defaults: Ask = async (s,qs) => (await force(s,qs)).map((score,i)=>{
  const id = /^(?:Match|Guard) \[([^\]]+)\]/.exec(qs[i]!.label ?? "")?.[1]
  return id && alternatives.has(id) ? 0 : score
})
for (const strategy of [force,defaults]) {
  active.length = 1
  for (const event of events) {
    active.push(event)
    inputs.length = 0
    const evaluated = new Set<string>()
    const decisions = await evaluate(rules,active,strategy,{evaluated})
    for (const id of evaluated) {
      assert.equal(decisions.find(d=>d.id===id)?.verdict,"pass",id)
      reached.add(id)
    }
    const evidence = eventContent(event)
    for (const {id,items} of inputs) {
      const compare = instructions.find(r=>r.id===id)!.context!.compare
      assert.deepEqual(items,compare ? [eventContent(active[0]!),evidence] : [evidence],id)
    }
  }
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
      // A forced applicability bit supplies no binding. A comparison
      // must not guess which of the two human messages was matched.
      const unavailable = last===missing || !!r.context?.compare
      assert.equal(missingChecks.has(r.id),due && unavailable,r.id)
      assert.equal(evaluated.has(r.id),due && !unavailable,r.id)
      assert.equal(decisions[i]!.verdict, evaluated.has(r.id) ? "pass" : "inconclusive",r.id)
      checks++
    }
    const evidence = eventContent(last)
    for (const {items} of inputs) assert.deepEqual(items,[evidence])
    assert.equal(inputs.length,evaluated.size*2)
  }
}

// A nonmatching continuation must not replace a matched event. Exercise
// isolated scoring and combined review with the same labels and inputs.
const compare: Rule = {...rule,context:{on:"prompt",compare:true}}
const paths = [graph[0]!, compare]
inputs.length = 0
const selected = await optimize([],paths,compare,new Map([[compare.id,[
  {events:[start,add,stop("bad")],expect:["inconclusive","inapplicable","violation"]},
  {events:[start,add,done],expect:["inconclusive","inapplicable","pass"]}
]]]),judge,quietReport(),{matches:[],criteria:[]},{timely:true})
assert.deepEqual(selected,compare)
// The isolated criterion search and three combined host replays each
// evaluate the two verdicts against the same binding.
assert.equal(inputs.length,16)
assert.equal(inputs.filter(({items})=>"lastUserInput" in items[0]!).length,4)
for (const {items} of inputs) {
  const host = "hookEventName" in items.at(-1)! ? "antigravity" : "codex"
  assert.deepEqual(items,[eventContent(start,host),items.at(-1)])
}
assert.throws(()=>serialize({...graph[0]!,context:{on:"prompt",compare:true}}))

// Both turns match, but competing guidance fills the second prompt's budget.
// The disclosure in the first turn cannot satisfy the new obligation.
const peers:Rule[] = Array.from({length:8}, (_,i) => ({
  ...node("peer-"+i,"An invitation arrived.","prompt",[],"x".repeat(2000)), when:{signal:"practice-invited"}
}))
const next:Event = {...start,signals:["practice-invited"]}
const disconnected = [{events:[start,next,done],expect:["inconclusive","inconclusive","pass"]}] as const
const ledger = await reviewDraft([], [...peers,...paths], new Map([[compare.id,disconnected]]),
  compare.id,judge,quietReport(),"Timing")
assert(ledger.get(JSON.stringify([start]))!.sent.has(compare.id))
assert.deepEqual(ledger.get(JSON.stringify([start,next]))!.sent, new Set(peers.map(rule=>rule.id)))
assert.throws(()=>timely(ledger,compare.id,disconnected),/No guidance before the required verdict/)

// A close takes effect on the next event. Isolated scoring must also
// preserve the parent path of a later-only instruction.
const finish = node("finish","Report completed.","stop",["report"],"",false,"report")
inputs.length = 0
const closing = [...paths,finish]
assert.equal((await evaluate(closing,[start,done],force))[0]!.verdict,"pass")
assert.deepEqual(inputs[0]!.items,[eventContent(start),eventContent(done)])
assert.equal((await evaluate(closing,[start,done,done],force))[0]!.applicable,false)
const follow: Ask = async (s,qs) => (await judge(s,qs)).map((score,i) =>
  qs[i]!.label === "Match [ready]" ? 1 : score)
const later: Rule = {...compare,context:{on:"prompt",later:true,compare:true}}
inputs.length = 0
assert.deepEqual(await optimize([],[graph[0]!,later],later,new Map([[later.id,[
  {events:[start,add,done],expect:["inapplicable","inconclusive","pass"]}
]]]),follow,quietReport(),{matches:[],criteria:[]}),later)
for (const {items} of inputs) {
  const host = "hookEventName" in items.at(-1)! ? "antigravity" : "codex"
  assert.deepEqual(items,[eventContent(add,host),eventContent(done,host)])
}

// A new matched result replaces the original subject. An optimistic
// correction answer cannot credit this pass to a different subject.
const read: Rule = {...compare,context:{on:"result",compare:true},checkEvidence:["stop"]}
const firstRead = {...result,success:true}
const again = {...request,call:"b",text:"another file"}
const nextRead = {...again,kind:"result" as const,success:true}
inputs.length = 0
const latest = await evaluate([graph[0]!,read],[start,request,firstRead,stop("bad"),again,nextRead,done],
  force,{interventions:new Map([[read.id,3]]),followUp:true})
assert.equal(latest[0]!.verdict,"pass")
assert(!latest[0]!.resolves)
assert.deepEqual(inputs[0]!.items,[eventContent(nextRead),eventContent(done)])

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
// A second human message replaces the observed prompt on this path.
const scoped: Rule = {...rule,parents:undefined,context:undefined,evidence:["prompt"]}
for (const next of [add,prompt(add.text!)]) {
  const [check] = await evaluate([scoped],[start,next,done],judge)
  assert.equal(check?.applicable,false)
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
