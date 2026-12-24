// Synthetic provider receipts exercise the journal and offline dashboard.
// Counts here test attribution only. No provider, package install or disk cache.
import assert from "node:assert/strict"
import { evaluate } from "../../session/engine.ts"
import { assess } from "../../session/assessment.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event } from "../../session/types.ts"
import { withTrace } from "../../src/trace-scope.ts"
import { cacheReport } from "../../timeline/trace-cache.ts"
import { replayTrace } from "../../timeline/trace-replay.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
import { node, prompt, stop } from "./contextual-fixture.ts"

const model = "fixture", session = "prompt-cache"
const rules = [node("draft","The user asks for a draft.","prompt",[],"Draft the guide."),
  node("other","The user asks about pricing.","prompt")]
const ask = prompt("Draft a guide.")
const events: Event[] = [ask, { kind:"request", call:"read", tool:"Read" },
  { kind:"result", call:"read", tool:"Read", success:true }, stop("Drafted."), ask]
const records: TraceEvent[] = []
const state: State = { events:[], seen:[], active:[] }
const cache = { model, matches:new Map<string,number>() }
for (const [i,event] of events.entries()) {
  const id = "event-" + i, revision = i + 1
  advance(state,{...event})
  const row: TraceEvent = {
    id, revision, model, session, rules, at:i, ms:0, host:"codex", kind:event.kind, event,
    prefix:structuredClone(state.events), incremental:true, title:"", matched:[], sent:[], rulesTouched:[],
    blocked:false, learning:false, guidance:0, requests:0, questions:0, tokens:0, unmetered:0, cost:null, steps:[]
  }
  const result = await withTrace((kind,fields) => {
    if (kind === "fields") Object.assign(row,fields)
  }, () => assess({ host:"codex",session,event }, {session,id,revision,state,prior:[]},
    rules, async (input,questions) => {
      const scores = questions.map(({label}) => /^(Match \[draft\]|Compliance)/.test(label ?? "") ? .99 : .01)
      const batch = { state:input, questions, scores, at:i }
      row.steps.push({ ...batch, kind:"assessment" }, { ...batch, kind:"model", status:"ok", source:"session",
        providers:[{ cached:[], duplicates:[], requests:[{ tokens:100, attempts:[{}] }] }] })
      return scores
    }, model,cache))
  row.decisions = result.decisions
  row.sessionReply = result.reply
  row.sent = result.observations.filter(o=>o.disclosed).map(o=>o.rule)
  records.push(row)
}

const { linked, avoided, tokens } = cacheReport(records)
assert.deepEqual([linked,avoided,tokens],[2,1,100])
assert.equal(cacheReport(records.slice(0,-1)).avoided,0)
// A tool event may itself evaluate the same prompt-only batch. Its
// complete receipt proves reuse immediately. A partial receipt invalidates
// that origin for both the tool event and the next prompt.
const toolReuse = structuredClone(records)
toolReuse[1]!.graph = structuredClone(toolReuse.at(-1)!.graph!)
assert.equal(cacheReport(toolReuse.slice(0,2)).avoided,1)
assert.equal(cacheReport(toolReuse).avoided,2)
toolReuse[1]!.graph!.pop()
assert.equal(cacheReport(toolReuse).avoided,0)
assert((await replayTrace(toolReuse,{mode:"offline",traversal:"full"})).events.at(-1)!.missing >= 2)
const rebuild = structuredClone(records)
rebuild[0]!.steps.unshift(...structuredClone(records[0]!.steps))
assert.equal(cacheReport(rebuild).avoided,1)
// Attribution follows the ordered request even when another path uses
// different local IDs. Historical receipts without indices stay conservative.
const renamed = structuredClone(records)
for (const n of renamed.at(-1)!.graph!) n.id = "alternate-"+n.id
assert.equal(cacheReport(renamed).avoided,1)
const legacy = structuredClone(records)
for (const r of legacy) for (const n of r.graph ?? []) delete n.promptIndex
assert.equal(cacheReport(legacy).avoided,1)
for (const n of legacy.at(-1)!.graph!) n.id = "alternate-"+n.id
assert.equal(cacheReport(legacy).avoided,0)
const paired = await replayTrace(records,{mode:"offline",traversal:"both"})
assert("pairs" in paired)
assert.deepEqual(paired.pairs,events.map(()=>"same"))
assert(paired.events.every(e=>e.changed===false))
assert.equal(paired.full.questions - paired.questions,2)
assert.deepEqual(paired.events.at(-1)?.candidate?.sent,["draft"])

// Scores cannot be reconstructed if a single member was freshly evaluated
// without a recorded response, or if the last intact batch is untraceable.
for (const alter of [
  (rows:TraceEvent[]) => { rows.at(-1)!.revision!++ },
  (rows:TraceEvent[]) => { rows[2]!.model = "different" },
  (rows:TraceEvent[]) => { rows.at(-1)!.graph![0]!.score = .8 },
  (rows:TraceEvent[]) => { rows.at(-1)!.graph![0]!.promptBatch = "different" },
  (rows:TraceEvent[]) => { rows.at(-1)!.graph![0]!.source = "asked" },
  (rows:TraceEvent[]) => { delete rows.at(-1)!.graph![0]!.promptIndex },
  (rows:TraceEvent[]) => { rows.at(-1)!.graph![0]!.promptIndex = rows.at(-1)!.graph![1]!.promptIndex }
]) {
  const variant = structuredClone(records)
  alter(variant)
  assert.equal(cacheReport(variant).avoided,0)
  const full = await replayTrace(variant,{mode:"offline",traversal:"full"})
  assert(full.events.at(-1)!.missing >= 2)
}
console.log("Prompt batch attribution and replay passed through request, result and Stop")

// Vary the number, identities and contents of unrelated calls. A changed
// reply or requirement must still change the verdict request.
async function verdict(calls: string[], text = "Drafted.", guidance = "Draft the guide.", pass = rules[0]!.criteria!.false) {
  const history: Event[] = calls.flatMap(call => [
    {kind:"request",call,tool:"collaborationspawn_agent",text:"different work "+call},
    {kind:"result",call,tool:"collaborationspawn_agent",signals:["agent-started"]}
  ])
  const current: Event = {...stop(text),agentCompletions:calls,signals:["agent-completed"]}
  const requests:string[]=[]
  await evaluate([{...rules[0]!,body:guidance,criteria:{...rules[0]!.criteria!,false:pass}}], [ask,...history,current], async (input,questions) => {
    if (questions.some(q=>q.label?.startsWith("Violation"))) requests.push(JSON.stringify([input,questions]))
    return questions.map(q=>q.label?.startsWith("Violation") ? 0 : 1)
  })
  assert.equal(requests.length,1)
  return requests[0]!
}
const first = await verdict(["short"])
assert.equal(first,await verdict(Array.from({length:40},(_,i)=>"unrelated-"+i)))
assert.notEqual(first,await verdict(["short"],"Different response"))
assert.equal(first,await verdict(["short"],"Drafted.","Explain the guide."))
assert.notEqual(first,await verdict(["short"],"Drafted.",undefined,"The reply reports a missing draft."))
assert(!first.includes("agentCompletions") && !first.includes("short"))
console.log("Contextual verdict unchanged across different operations and completion IDs")

// Count requests, cache hits and partial overlap independently. Neither
// the same input nor one matching predicate makes a different batch free.
function receipt(digest:string,words:string[],label?:string) {
  return {
    kind:"model",at:0,source:"session",status:"ok",state:"same evidence",
    questions:words.map(instructions=>({instructions,label,criteria:{true:"yes",false:"no"}})),
    providers:[{key:"test-provider",cached:[],duplicates:[],requests:[{
      digest,indices:words.map((_,i)=>i),scores:words.map(()=>.93),attempts:[{}],tokens:12
    }]}]
  }
}
const metrics=cacheReport([{id:"sample",kind:"prompt",session:"one",steps:[
  receipt("one",["Match [draft] Draft","Match [guide] Guide"]),
  receipt("two",["Match [guide] Guide","Match [draft] Draft"]),
  receipt("one",["Match [draft] Draft","Match [guide] Guide"]),
  receipt("three",["Does event 1 meet this condition?"],"Guard [gate]"),
  receipt("four",["Is this direct feedback?"],"Learning"),
  {kind:"reuse",at:0,family:"guard"},{kind:"reuse",at:0,family:"learning"}
]}])
assert.deepEqual(metrics.calls,{match:3,guard:1,learning:1,other:0})
assert.deepEqual(metrics.reuse,{guard:1,learning:1})
assert.equal(metrics.repeats.length,1)
assert.equal(metrics.embeddedLabels,2)
assert.equal(metrics.sameInput,2)
assert.equal(metrics.changedPeers,2)
const redacted = cacheReport([{id:"limited",kind:"prompt",session:"one",steps:[
  {...receipt("one",["Match [draft] Draft"]),state:undefined},
  {...receipt("two",["Match [draft] Draft"]),state:undefined}
]}])
assert.equal(redacted.requests,2)
assert.equal(redacted.embeddedLabels,2)
assert.equal(redacted.sameInput+redacted.changedPeers,0)

// Scenario requests have no rubric. Changed peers are still observable.
const one=receipt("a",["Draft?","Review?"],"Match [draft]")
const two=receipt("b",["Draft?","Publish?"],"Match [copy]")
const plain=cacheReport([{id:"current",kind:"prompt",session:"one",steps:
  [one,two].map(step=>({...step,questions:step.questions.map(({instructions,label})=>({instructions,label}))}))}])
assert.deepEqual([plain.sameInput,plain.changedPeers,plain.embeddedLabels],[1,1,0])
