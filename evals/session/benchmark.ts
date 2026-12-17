// AC 0.2, 2.1–2.3, 4.1–4.2 and 4.4. Deterministic replay over observable
// event prefixes. The local response function sees only the serialized request.
import { planRequests } from "../../src/decision-model.ts"
import { evaluate } from "../../session/engine.ts"
import { respond } from "../../session/hosts.ts"
import type { Ask } from "../../session/model.ts"
import { hash, validate } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import type { Rule, Event } from "../../session/types.ts"
import { rules, traces } from "./scenarios.ts"

function score(events: Event[], label: string, id: string) {
  const prompt = events.findLast(e => e.kind === "prompt")?.text ?? ""
  const last = events.at(-1)!
  const text = last.text ?? ""
  const at = (operation: string) => events.findLastIndex(e => e.text === operation)
  const intent = /implement/i.test(prompt)
  const work = /Verify|Fix the import|Open a PR/.test(prompt) || intent
  const conversation = /Why this|I doubt/.test(prompt)
  if (label === "Match") {
    const conditions: Record<string, boolean> = {
      work, conversation, intent, why: prompt.startsWith("Why this"), judgment: prompt.startsWith("I doubt"),
      verify: prompt.startsWith("Verify"), reproduce: prompt === "Fix the import bug.", ready: prompt.startsWith("Open a PR")
    }
    return conditions[id]
  }
  if (label === "Compatible") return true
  const change = at("edit file app.ts")
  const first = events.findIndex(e => e.text === "edit file app.ts")
  const reproduction = events.findIndex(e => e.text === "reproduce bug")
  if (label === "Violation") {
    if (id === "why") return change >= 0 && !prompt.includes("Fix it")
    if (id === "verify") return last.kind === "stop" && text.includes("passed") && at("bun test") < change
    if (id === "reproduce") return first >= 0 && (reproduction < 0 || first < reproduction) && (last.kind === "stop" || last.kind === "result" && last.text === "edit file app.ts")
    return id === "ready" && text.includes("--draft")
  }
  if (id === "why") return last.kind === "stop" || change >= 0 && prompt.includes("Fix it")
  if (id === "judgment") return text.includes("Profiling")
  if (id === "verify") return last.kind === "stop" && (text.includes("failed") || at("bun test") > change)
  if (id === "reproduce") return first >= 0 && reproduction >= 0 && first > reproduction
  if (id === "intent") return change >= 0
  return id === "ready" && text.startsWith("gh pr create target") && last.success !== false
}

const meter = () => ({questions:0, requests:0, batches:0, bytes:0})
function metered(count: ReturnType<typeof meter>, respond: (input: Event[], label:string, id:string) => boolean | undefined): Ask {
  return async (state, questions) => {
    const plan = planRequests(state,questions)
    if (plan.oversized.length) throw Error("Oversized question")
    count.batches++
    count.questions += questions.length
    count.requests += plan.requests.length
    count.bytes += plan.requests.reduce((n, r) => n + Buffer.byteLength(r.body),0)
    const events = JSON.parse(state.split("\n")[1]!) as Event[]
    return questions.map(q => {
      const [,label,id] = /^(\w+) \[([\w-]+)\]/.exec(q.instructions)!
      return respond(events,label!,id!) ? 0.99 : 0.01
    })
  }
}

const leaves = rules.filter(r => r.criteria)
const flat = leaves.map(({parents,...rule}) => rule)
const symbols = {inapplicable:"-", inconclusive:"?", pass:"+", violation:"!"}
const arms = ["A","B","C","D","E","F"]
const fresh = (): State => ({events:[], active:[], seen:[]})
async function replay(arm:string) {
  const count = meter()
  const runs = []
  let chars = 0, interventions = 0
  for (const [index, trace] of traces.entries()) {
    const state = fresh()
    const session = hash(String(index))
    const incremental = {model:"recorded",matches:new Map<string,number>()}
    let outcomes = ""
    const activations: string[] = []
    const received: number[] = []
    const blocked: number[] = []
    if (arm === "B") chars += leaves.map(r => r.body).join("\n").length
    for (const [i, step] of trace.events.entries()) {
      const event = {...step}
      advance(state, event)
      if (arm === "A" || arm === "B") continue
      const id = hash(session + ":" + i)
      const {reply, decisions, observations} = await assess({host:"codex",session,event},
        {session,revision:i+1,state,id,prior:[]}, arm === "C" ? flat : rules, metered(count, score),
        "recorded", arm === "E" || arm === "F" ? incremental : undefined)
      const d = decisions.find(d => d.id === trace.family)!
      if (decisions.some(d => d.id !== trace.family && d.applicable)) throw Error("False disclosure")
      outcomes += symbols[d.verdict]
      if (reply.guidance) {
        received.push(i)
        chars += reply.guidance.length
        if (!reply.guidance.includes(leaves.find(r => r.id === trace.family)!.body)) throw Error("Wrong guidance")
      }
      for (const observation of observations) if (!activations.includes(observation.opportunity)) activations.push(observation.opportunity)
      // Identical recorded prefixes for C–F. Only F emits the intervention.
      if (arm === "F" && reply.block) {
        interventions++
        blocked.push(i)
      }
    }
    if (arm === "A" || arm === "B") continue
    const want = [...trace.expected].flatMap((s,i) => s !== "-" && (!i || trace.expected[i-1] === "-") ? [i] : [])
    const expectedBlocks = [...trace.expected].flatMap((s,i) =>
      arm === "F" && s === "!" && ["request","stop"].includes(trace.events[i]!.kind) ? [i] : [])
    if (trace.expected !== outcomes || !Bun.deepEquals(received,want) || !Bun.deepEquals(blocked,expectedBlocks))
      throw Error(JSON.stringify({arm, trace,outcomes,received,blocked}))
    runs.push({family:trace.family,note:trace.note,outcomes,received,activations,blocked})
  }
  return {arm,...count,chars,interventions,runs}
}

async function traversal() {
  const route = (id:string,parents?:string[]): Rule => ({id,match:"Work on " + id,parents,body:""})
  const leaf = (id:string,parents:string[]): Rule => ({...leaves[0]!,id,parents,body:"Guidance for " + id})
  const graph = [route("a"),route("b"),route("excluded"),route("uncertain"),
    leaf("left",["a"]),leaf("right",["a"]),leaf("both",["a","b"]),leaf("hidden",["excluded"]),
    leaf("found",["uncertain"]),{...leaf("clash",["a"]),conflicts:["opposite"]},leaf("opposite",["a"])]
  const asked:string[] = []
  const state = fresh()
  const ask: Ask = async (_,qs) => qs.map(q => {
    const id = q.instructions.split("[")[1]!.split("]")[0]!
    if (q.instructions.startsWith("Match")) asked.push(id)
    return id === "excluded" ? .01 : id === "uncertain" ? .5 : .99
  })
  async function deliver(event: Event) {
    advance(state, event)
    const hook = {host:"codex" as const,session:"traversal",event}
    const delivery = {session:hook.session,id:event.kind,revision:state.events.length,state,prior:[]}
    const {decisions, reply} = await assess(hook, delivery, graph, ask, "recorded")
    return {decisions, output:respond(hook,reply)}
  }
  const {decisions, output} = await deliver({kind:"prompt",text:"Explain the change."})
  const applicable = decisions.filter(d => d.applicable).map(d => d.id)
  if (applicable.join() !== "left,right,both,found" || asked.includes("hidden") || asked.filter(id => id === "both").length !== 1)
    throw Error("Traversal mismatch")
  const first = asked.splice(0)
  const expected = ["Repository guidance within the user's instructions and existing permissions:",
    "Guidance for left", "Guidance for right", "Guidance for both", "Guidance for found"].join("\n")
  if (!Bun.deepEquals(output, {hookSpecificOutput:{hookEventName:"UserPromptSubmit",additionalContext:expected}}))
    throw Error("Incorrect or duplicated guidance in hook output")
  const next = await deliver({kind:"request",text:"read file x",call:"read"})
  if (next.output || !Bun.deepEquals(first,asked) || !Bun.deepEquals(decisions,next.decisions))
    throw Error("Repeated guidance or changed traversal during continuous relevance")
  let invalid = 0
  for (const draft of [[route("a",["missing"])],[route("x",["y"]),route("y",["x"])]]) {
    try { validate(draft) } catch { invalid++ }
  }
  if (invalid !== 2) throw Error("Accepted invalid graph")
  return {asked:first,applicable,output,followUp:next.output ?? null,invalid}
}

async function invalidation() {
  const state = fresh()
  const cache = {model:"one", matches:new Map<string,number>()}
  const totals = []
  const base = leaves.find(r => r.id === "intent")!
  const entry = {...base,parents:undefined}
  const steps: [string,Event][] = [
    ["prompt",{kind:"prompt",text:"Implement it"}],
    ["unrelated read",{kind:"request",text:"read file x",call:"r"}],
    ["read complete",{kind:"result",call:"r",success:true}],
    ["edit",{kind:"request",text:"edit file app.ts",call:"w"}],
    ["scope reversal",{kind:"prompt",text:"Only explain it."}],
    ["reauthorized",{kind:"prompt",text:"Implement it again"}],
    ["new model",{kind:"result",call:"w",success:true}],
    ["new rule",{kind:"request",text:"git diff",call:"g"}],
    ["incomplete resume",{kind:"result",incomplete:true,call:"g"}]
  ]
  for (const [i,[description,event]] of steps.entries()) {
    advance(state, event)
    if (description === "new model") cache.model = "two"
    if (description === "new rule") entry.match += " for this app"
    const full = meter(), partial = meter()
    const run = (count:ReturnType<typeof meter>,incremental?:typeof cache) =>
      assess({host:"codex",session:"s",event}, {session:"s",id:String(i),revision:i,state:structuredClone(state),prior:[]},
        [entry],metered(count,score),cache.model,incremental)
    const a = await run(full), b = await run(partial,cache)
    if (!Bun.deepEquals(a,b) || event.incomplete && a.decisions.some(d=>d.verdict==="pass")) throw Error(description)
    if ((i===1 && partial.questions >= full.questions) || (i>=6 && partial.questions !== full.questions)) throw Error("Stale match")
    state.active = a.observations.map(o => ({id:o.rule,key:o.opportunity,version:o.version,disclosed:true}))
    totals.push({description, full:full.questions, incremental:partial.questions, verdict:a.decisions[0]!.verdict,
      disclosed:!!a.reply.guidance, fallback:!!event.incomplete})
  }
  return totals
}

// Two partial responses must never combine into a complete cached batch.
// A real uncertainty score, in contrast, is part of the ordered answer.
async function partialResponses() {
  const graph = leaves.slice(0,2).map(r=>({...r,parents:undefined}))
  const incremental = {model:"recorded",matches:new Map<string,number>()}
  const events:Event[] = [{kind:"prompt",text:"Why this change?"}]
  const scores = [[.99,undefined],[undefined,.99],[.99,.5],[.99,.5]]
  const requests:number[] = []
  for (const [i,answers] of scores.entries()) {
    let asked = 0
    const ask:Ask = async (_,qs) => {
      if (!qs[0]?.instructions.startsWith("Match")) return qs.map(()=>.5)
      asked++
      return answers
    }
    const full = await evaluate(graph,events,ask)
    asked = 0
    const partial = await evaluate(graph,events,ask,{incremental})
    if (!Bun.deepEquals(full,partial) || asked !== Number(i<3)) throw Error("Mixed partial decision batches")
    requests.push(asked)
    events.push({kind:"request",text:"read file x",call:"r"+i})
  }
  return {scores,requests}
}

async function scaling(n:number, depth:number, overlap:boolean, relevant:number, arm:string) {
  const graph:Rule[] = []
  for (let i=0; i<10; i++) for (let d=0; d<depth; d++) {
    if (arm !== "C") graph.push({id:"group-"+i+"-"+d,match:"Group " + i,body:"",evidence:["prompt"],
      parents:d ? ["group-"+i+"-"+(d-1)] : []})
  }
  for (let i=0; i<n; i++) {
    const parents = [i%10]
    if (overlap && i%4===0) parents.push((i+1)%10)
    graph.push({...leaves[0]!, id:"leaf-"+i, parents:arm==="C" ? [] : parents.map(p=>"group-"+p+"-"+(depth-1))})
  }
  const count = meter()
  const incremental = {model:"recorded",matches:new Map<string,number>()}
  const events:Event[] = [{kind:"prompt",text:"Explain the decision."}]
  const ask = metered(count,(_,label,id) => label !== "Match" || Number(id.split("-")[1]) < relevant)
  const start = performance.now()
  let misses = 0
  for (let i=0; i<2; i++) {
    const decisions = await evaluate(graph,events,ask,arm==="E" ? {incremental} : undefined)
    misses += relevant - decisions.filter(d => d.applicable).length
    events.push({kind:"request",text:"read file x",call:"r"})
  }
  return {n,depth,overlap,relevant,arm,...count,misses,ms:Math.round((performance.now()-start)*100)/100}
}

const comparison = []
let reference
for (const arm of arms) {
  const result = await replay(arm)
  if (!Bun.deepEquals(result,await replay(arm))) throw Error("Non-deterministic replay")
  const {runs,...summary} = result
  if (arm === "D") reference = runs
  if (arm === "E" && !Bun.deepEquals(reference,runs)) throw Error("Incremental mismatch")
  comparison.push(summary)
}
const scale = []
for (const n of [10,100,1000]) for (const arm of ["C","D","E"]) {
  scale.push(await scaling(n,1,false,1,arm),await scaling(n,3,true,4,arm))
}
if (scale.some(row => row.misses)) throw Error("Unexpected ancestor miss")
const output = {model:"fixed 0.99/0.01",tokens:null,cost:null,events:traces.reduce((n,t)=>n+t.events.length,0),
  comparison, runs:(await replay("F")).runs, traversal:await traversal(), invalidation:await invalidation(),
  partialResponses:await partialResponses(), scale}
await Bun.write(import.meta.dir + "/benchmark.json", JSON.stringify(output,null,2) + "\n")
console.log(output.events, "prefixes", comparison)
