// bun --no-env-file evals/session/contextual.ts after building and packing.
import assert from "node:assert/strict"
import { unlink } from "node:fs/promises"
import { assess } from "../../session/assessment.ts"
import { matches, type Match } from "../../session/engine.ts"
import { normalize } from "../../session/hosts.ts"
import type { Ask } from "../../session/model.ts"
import { parseRule, serialize, validate } from "../../session/rules.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event, Rule } from "../../session/types.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
import { readingView } from "../../timeline/trace-messages.ts"
import { branches, outcome } from "../../timeline/trace-reader.js"
import { node, prompt, review, stop } from "./contextual-fixture.ts"
import { pkg, project } from "./hosts-project.ts"

const start = prompt("viewer draft")
const approval = stop("approve version one")
const yes = prompt("Yes.")
const open = [start,approval]
const wrapper = (question:string, answer:string) => "<send_user_message_question_reply>" +
  JSON.stringify([{questionItemId:"PRIVATE_MARKER", question, answer}]) + "</send_user_message_question_reply>"
const linked = normalize({hook_event_name:"UserPromptSubmit",session_id:"test",prompt:wrapper("approve","Yes.")},"codex")!
assert.deepEqual(linked.event,prompt("Yes."))
assert.deepEqual(linked.passages,[])
// The trace reader still understands prior recordings with a local link.
const linkedView = readingView([{id:"reply",kind:"prompt",event:prompt("Yes.","approve")} as TraceEvent])[0]!
assert(linkedView.prompt?.question)
assert(!JSON.stringify(linkedView.prompt.text).includes("approve"))
// Score the observable scenario. The two agreement branches deliberately
// ask the same question. Their different effects are selected by traversal.
const question = (s:string) => scenarioQuestion(s).instructions
const tokens = new Map(review.filter(r=>r.match!=="_").map(r=>[question(r.match),r.id]))
const example = review.find(r=>r.criteria)!.criteria!
const ask:Ask = async (state, questions) => questions.map(({instructions:q}) => {
  assert(!state.includes("PRIVATE_MARKER"))
  assert(!q.includes("parent path") && !q.includes("Guidance under consideration"))
  assert.notEqual(q,question("_"))
  const evidence = JSON.parse(state)
  if (Array.isArray(evidence.instructions)) {
    for (const {index} of evidence.instructions) {
      if (q===question(`Instruction ${index} can be followed alongside all the other instructions`)) return .99
      if (q===question(`Instruction ${index} contradicts another instruction`)) return .01
    }
  }
  if (q===question("The current reply corrects the previous reply on the same task")) {
    assert.equal(evidence.previous.last_assistant_message,"bad")
    return evidence.current.last_assistant_message==="fixed" ? .99 : .01
  }
  if (q===question(example.true) || q===question(example.false))
    return (q===question(example.true)) === (evidence.last_assistant_message==="bad") ? .99 : .01
  const text:string = evidence.prompt ?? evidence.last_assistant_message ?? evidence.tool_input ?? ""
  if (q===question("The user agrees.") || q===question("apply")) {
    assert.deepEqual(evidence,{hook_event_name:"UserPromptSubmit",prompt:text})
    if (text === "timeout") return undefined
    if (text === "maybe") return .5
    return text === "Yes." ? .99 : .01
  }
  const token=tokens.get(q)
  // Single-word synthetic conditions match their own word in the fixture.
  return text.split(" ").some(word=>token===word || word && q===question(word)) ? .99 : .01
})
const empty = ():State => ({events:[],active:[],seen:[]})
const session = "fixture"
const run = (state:State,rules:Rule[], event:Event, index:number, warm?:Map<string,number>,rebuild=false) => {
  advance(state,{...event})
  if(rebuild) delete state.context
  return assess({host:"codex",session,event,followUp:event.text === "fixed"},
    {state,session,revision:index,id:String(index),prior:[]},rules,ask,"fixture",
    warm && {model:"fixture",matches:warm})
}

let prefixes=0
async function pair(events:Event[], rules = review) {
  const state = empty(), fresh = empty(), scores = new Map<string,number>()
  const observations = []
  for (const [i,event] of events.entries()) {
    const result = await run(state,rules,event,i,scores)
    assert.deepEqual(result,await run(fresh,rules,event,i,undefined,true))
    assert.deepEqual(state,fresh)
    observations.push(result)
    prefixes++
  }
  return observations
}
const sent = (row:Awaited<ReturnType<typeof run>>) => row.observations.filter(o=>o.disclosed).map(o=>o.rule)
const graph = async (events:Event[],rules=review) => {
  const graph = new Map<string,Match>()
  await matches(rules,events,ask,{graph})
  return graph
}
const guide = await Bun.file(import.meta.dir+"/../../docs/contextual-matching.md").text()
const examples = Array.from(guide.matchAll(/```markdown\n([\s\S]+?)\n```/g),m=>m[1]!)
const documented = ["viewer","approve","implement","pending"].map((id,i)=>parseRule(id,examples[i]!))
validate(documented)
assert.deepEqual((await pair(open.concat(yes),documented)).map(sent),[[],[],["implement"]])
for (const rule of review) assert.equal(serialize(parseRule(rule.id,serialize(rule))),serialize(rule))
assert.throws(()=>validate([...review,{...review[8]!,id:"duplicate"}]))
assert.throws(()=>validate([node("x","_", "prompt")]))
assert.throws(()=>validate([node("x","x","prompt",["x"])]))
assert.throws(()=>validate([...review,node("orphan","fail","prompt",["viewer"],"",false,"perf")]))
const rows = await pair([...open,prompt("perf"),prompt("changes"),yes,stop("approve version two"),yes,
  stop("bad"),stop("fixed"),prompt("hello"),stop("done verify update"),prompt("scope"),stop("done verify update")])
assert.deepEqual(rows.map(sent),[["draft"],[],["perf"],["changes"],[],[],["implement"],[],[],[],[],["scope"],[]])
assert(rows[7]!.reply.block && rows[8]!.observations.some(o=>o.rule==="implement" && o.resolves))
assert.deepEqual(rows[10]!.decisions.filter(d=>d.applicable).map(d=>d.id),["verify","update"])
assert.deepEqual(rows[12]!.decisions.filter(d=>d.applicable).map(d=>d.id),["scope"])
assert.deepEqual((await pair([start,stop("revise"),yes])).map(sent),[["draft"],[],["edit"]])
// A quoted question cannot establish a new proposal. An observed Stop can.
assert.deepEqual((await pair([start,linked.event!])).map(sent),[["draft"],[]])
assert.deepEqual((await pair([start,stop("approve"),linked.event!])).map(sent),[["draft"],[],["implement"]])
// A parent that matched the longer message already established the
// context. A partial selection has exactly the effect of the same bare Yes.
assert.deepEqual((await pair([...open,linked.event!])).map(sent),[["draft"],[],["implement"]])
assert.deepEqual((await pair([start,yes])).map(sent),[["draft"],[]])
assert.deepEqual((await pair([...open,prompt("decline"),yes])).map(sent),[["draft"],[],["decline"],[]])
assert.equal((await graph([...open,prompt("perf")])).get("pending")?.applicable,true)
for (const text of ["maybe","timeout"]) {
  const nodes = await graph([...open,prompt(text)])
  assert.equal(nodes.get("pending")?.applicable,undefined)
  assert.equal(nodes.get("implement")?.applicable,undefined)
}
const ambiguous = (await pair([...open,stop("revise"),yes])).at(-1)!
assert.deepEqual(sent(ambiguous),[])
assert(ambiguous.reply.guidance?.includes("which one"))
const bundle = normalize({hook_event_name:"UserPromptSubmit",session_id:"test",
  prompt:wrapper("approve","Yes.").replace("]</",',{"questionItemId":"two","question":"other","answer":"Yes please"}]</')},"codex")!
assert.equal(bundle.event?.replyTo,null)
assert.deepEqual(sent((await pair([...open,bundle.event!])).at(-1)!),[])
const nested = [node("alpha","alpha","prompt",[],"",true),
  node("approve","approve","question"),node("implement","apply","prompt",["approve"],"Implement.",true),
  node("revise","revise","question",["alpha"]),node("edit","apply","prompt",["revise"],"Edit.")]
const compound = await pair([prompt("alpha"),stop("approve revise"),prompt("Yes.","approve revise")],nested)
assert(!sent(compound[2]!).length && compound[2]!.reply.guidance?.includes("which one"))
const repeated = await pair([start,stop("approve first"),prompt("Yes.","approve first"),stop("approve second"),prompt("Yes.","approve second")])
assert.deepEqual(repeated.map(sent),[["draft"],[],["implement"],[],["implement"]])
const retained = await graph([...open,yes,prompt("hello")])
assert.equal(outcome(retained.get("implement")),"In context")
assert.equal(retained.get("implement")?.applicable,false)
assert.equal(retained.get("implement")?.retained,3)
const view = readingView([{id:"four",kind:"prompt",event:prompt("hello"),sent:[],rules:review,
  graph:[...retained.values()]} as unknown as TraceEvent])[0]!.tree!
assert.equal(view.count,0)
assert.equal(outcome(view.nodes.find(n=>n.id==="implement")),"In context")
assert(branches(view.nodes).get("approve").find((row:any)=>row.node.id==="implement").expanded)
assert.equal(view.nodes.find(n=>n.id==="pending")!.match,"Otherwise")

// A repeated input can reuse a local score. Changing the model or condition
// must reconstruct the open paths rather than borrow the previous answer.
const cache = {model:"first",matches:new Map<string,number>()}
const single = [node("viewer","viewer","prompt",[],"",true)]
await matches(single,[start],ask,{incremental:cache})
const reused = new Map<string,Match>()
await matches(single,[start],async()=>assert.fail("Expected a hit"),{incremental:cache, graph:reused})
assert.equal(reused.get("viewer")!.source,"reused")
// A prompt match depends on the exact local request. A different instruction
// can use the same score, but must deliver its own text. A closed gate must
// suppress even a warm affirmative, and partial peer batches must be rebuilt.
const local = [node("viewer","A viewer is requested.","prompt"),
  node("draft","A draft is needed.","prompt",["viewer"],"Draft the guide.")]
const localCache = {model:"fixture",matches:new Map<string,number>()}
const inspect = async (rules:Rule[], expected:string[], want:string) => {
  const asked:string[]=[]
  const model:Ask = async (input,qs) => qs.map(q=>{
    const rule=rules.find(r=>q.instructions===question(r.match))
    assert(rule,q.instructions)
    assert.equal(q.criteria,undefined)
    assert.deepEqual(JSON.parse(input),{hook_event_name:"UserPromptSubmit",prompt:start.text})
    asked.push(rule.id)
    return rule.match==="Closed." || rule.match==="Another condition." ? .01 : .99
  })
  const state=empty()
  advance(state,start)
  const row=await assess({host:"codex",session,event:start},
    {session,state,revision:1,id:"local",prior:[]},rules,model,localCache.model,localCache)
  assert.deepEqual(asked,expected)
  assert.equal(row.reply.guidance?.endsWith(want) ?? false,!!want)
}
await inspect(local,["viewer","draft"],"Draft the guide.")
await inspect([local[0]!,{...local[1]!,body:"Revise the draft."}],[],"Revise the draft.")
// A rename must reuse the exact request in both directions.
await inspect([local[0]!,{...local[1]!,id:"outline"}],[],"Draft the guide.")
await inspect(local,[],"Draft the guide.")
await inspect([{...local[0]!,match:"Closed."},local[1]!],["viewer"],"")
const withPeer=[...local,node("extra","Another condition.","prompt",["viewer"])]
await inspect(withPeer,["viewer","extra","draft"],"Draft the guide.")
localCache.matches.delete([...localCache.matches.keys()].find(k=>k.endsWith(":1"))!)
await inspect(withPeer,["extra","draft"],"Draft the guide.")
await inspect(local,["draft"],"Draft the guide.")
localCache.model="another"
await inspect(local,["viewer","draft"],"Draft the guide.")
const changed = empty()
for (const [i,e] of open.entries()) await run(changed,review,e,i)
const without = review.map(r=>r.id==="approve" ? {...r,match:"Disabled"} : r)
const disabled:Ask = async (input,qs)=>(await ask(input,qs)).map((score,i)=>
  qs[i]!.instructions.includes("Disabled") ? .01 : score)
const recheck = await matches(without,[...open,yes],disabled,{context:{model:"fixture",previous:changed.context}})
assert.equal(recheck.get("implement"),false)
changed.canceled = true
assert.deepEqual(sent(await run(changed,review,yes,2)),[])
const shared = [node("alpha","alpha","prompt",[],"",true),node("beta","beta","prompt",[],"",true),
  node("both","both","prompt",["alpha","beta"],"Only once.",true),
  node("cancel","cancel","prompt",["alpha"],"",false,"alpha"),node("child","child","prompt",["both"],"Still open.")]
assert.deepEqual((await pair([prompt("alpha beta both"),prompt("cancel"),prompt("child")],shared)).map(sent),
  [["both"],[],["child"]])
const tools = [node("run","run","prompt",[],"",true),node("passed","passed","result",["run"],"",true),
  node("otherwise","_","result",["run"]),node("report","report","stop",["passed"],"Report it.")]
const delayed = empty()
for (const [i,event] of [prompt("run"),{kind:"request" as const,tool:"Edit",call:"a"},
  {kind:"result" as const,tool:"Edit",call:"a",text:"passed"}].entries()) await run(delayed,tools,event,i)
assert.equal((await graph(delayed.events,tools)).get("otherwise")?.applicable,undefined)
delayed.events[2]!.success=true
const original = structuredClone(delayed)
delete original.context
const recovered = await run(delayed,tools,stop("report"),3)
assert.equal(recovered.decisions[0]?.applicable,true)
assert.deepEqual(await run(original,tools,stop("report"),3),recovered)
assert.deepEqual(delayed,original)

// Reproductions from the independent review. Check actual delivery and
// intervention, including after an unrelated unknown operation outcome.
const closing = await pair([...open,yes,prompt("scope"),stop("bad")])
assert(closing.at(-1)!.reply.block?.includes("Request approval"))
const extra = await pair([start,{kind:"request",tool:"Bash",call:"a"},
  {kind:"result",tool:"Bash",call:"a"},approval,yes])
assert.deepEqual(sent(extra.at(-1)!),["implement"])
const clarified = await pair([...open,stop("revise"),yes,stop("approve explicit-subject"),yes])
assert(clarified[3]!.reply.guidance?.includes("which one"))
assert.deepEqual(sent(clarified.at(-1)!),["implement"])
const via = [node("a","a","prompt",[],"",true),node("b","b","prompt",[],"",true),
  node("mid","mid","prompt",["a","b"],"",true),node("return","return","prompt",["mid"],"",false,"a"),
  node("check","check","prompt",["a"],"Still applies.")]
assert.deepEqual(sent((await pair(["b mid","a","return","check"].map(t=>prompt(t)),via)).at(-1)!),["check"])
const transient = [node("root","root","prompt",[],"",true),node("child","child","prompt",["root"],"Be sensible."),
  node("saved","saved","prompt",["child"],"",true),node("rely","rely","prompt",["saved"],"Rely on saved.")]
assert.deepEqual(sent((await pair([prompt("root child saved"),prompt("rely")],transient)).at(-1)!),["rely"])
const request=(call:string):Event=>({kind:"request",tool:"Edit",call})
const result=(call:string,text:string):Event=>({kind:"result",tool:"Edit",text,call,success:true})
const interrupt=await pair([prompt("hello"),request("1"),result("1","check"),request("2"),
  result("2","other"),request("3"),result("3","check"),stop("bad")],
  [node("check","check","result",[],"Check it now.")])
assert.deepEqual(interrupt.flatMap(sent),["check"])
assert(interrupt.at(-1)!.reply.block)
const canceled=await pair([prompt("root earlier"),request("1"),result("1","cancel"),request("2"),
  result("2","descendant"),stop("bad")],[node("root","root","prompt",[],"",true),
  node("earlier","earlier","prompt",["root"],"Do work.",true),
  node("cancel","cancel","result",["root"],"Cancel work.",false,"root"),
  node("descendant","descendant","result",["earlier"],"Work permitted.")])
assert.deepEqual(canceled.flatMap(sent),["earlier","cancel"])
assert.deepEqual(canceled.at(-1)!.decisions.filter(d=>d.applicable).map(d=>d.id),["cancel"])
let cold=0
const backlog=Array.from({length:200},(_,i)=>i%2===0?start:approval)
const resumed=await matches(review,[...backlog,yes],async(s,q)=>{cold++;return ask(s,q)},
  {context:{model:"fixture",live:true}})
assert.equal(resumed.get("implement"),false)
assert(cold<=2)

// The installed Codex command uses a separate process for each event.
const p = await project("codex",undefined,ask)
try {
  await p.setup()
  await unlink(p.path(".lint-anything/session/ready.md"))
  for (const rule of review) await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
  const send = (text:string,turn:string) => p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/prompt.js","codex"],
    {session_id:"live",turn_id:turn,hook_event_name:"UserPromptSubmit",prompt:text})
  assert((await send("viewer draft","1")).includes("Draft the guide."))
  await p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/stop.js","codex"],
    {session_id:"live",turn_id:"1",hook_event_name:"Stop",last_assistant_message:"approve version one"})
  const output = await send(wrapper("approve","Yes."),"2")
  assert(output.includes("Implement the agreed behavior.") && !output.includes("Draft the guide."),output)
  assert(!(await send(wrapper("approve","Yes."),"2")).includes("Implement"))
} finally { await p.close() }
console.log("Contextual matching passed",prefixes,"fresh / incremental prefix pairs and installed Codex deliveries")
