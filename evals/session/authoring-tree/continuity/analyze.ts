// Offline analysis of matched projects using the frozen continuity protocol.
import { evaluate, type Match } from "../../../../session/engine.ts"
import { parseRule } from "../../../../session/rules.ts"
import { advance, type State } from "../../../../session/state.ts"
import type { Event } from "../../../../session/types.ts"
import type { Pair } from "./compare.ts"
import { tasks } from "./holdout.ts"

type Row = {
  task:string; arm:Pair["arm"]; index:number; valid:boolean; applicable:boolean; verdict:string
  actual:string|null; timely:boolean; disclosures:number[]; blocks:number[]; expectedBlock:boolean
  correctBlock:boolean; falseBlocks:number; missing:number; exact:boolean; requests:string[]
}
type Batch = {scores:(number|null)[]; tokens:number|null; requests:number|null; ms?:number}
type Settings = {model:string; url:string; threshold:number; usdPerMillionInputs:number}
const read = (name:string) => Bun.file(import.meta.dir + "/" + name + ".json").json()
const digest = (x:unknown) => new Bun.CryptoHasher("sha256").update(JSON.stringify(x)).digest("hex")
const authors:Pair[] = await read("authors")
const routing:Record<string,Batch> = await read("routing")
const {input,settings,rows}:{input:string; settings:Settings; rows:Row[]} = await read("results")
const judge:{input:string; batches:Record<string,Batch>} = await read("judge")
if (judge.input !== input || digest({settings,tasks,authors}) !== input) throw Error("Changed judge inputs")
const {model,url,threshold} = settings
const sum = (xs:number[]) => xs.reduce((a,b)=>a+b,0)

// These single-turn traces contain no retries. Each proposed denial is reset
// by the judge before the next event. evaluate leaves the evidence untouched.
async function diagnose(row:Row, draft:string, events:Event[]) {
  if (!row.valid) return "invalid"
  const rule = parseRule("practice",draft)
  const state:State = {events:[],seen:[],active:[]}
  const incremental = {model,matches:new Map<string,number>()}
  let request = 0
  for (const [i,event] of events.entries()) {
    advance(state,{...event})
    const graph = new Map<string,Match>(), blocked = new Set<string>()
    const [decision] = await evaluate([rule],state.events,async (evidence,questions) => {
      const key = digest({model,url,evidence,questions})
      const batch = judge.batches[key]
      if (key !== row.requests[request++] || batch?.scores.length !== questions.length)
        throw Error("Changed request for " + row.task)
      return batch.scores.map(s=>s??undefined)
    },{graph,blocked,incremental,thresholds:{match:threshold,verdict:threshold}})
    if (!!blocked.size !== row.blocks.includes(i)) throw Error("Changed intervention for " + row.task)
    if (i !== events.length-1) continue
    if (decision?.verdict !== row.actual || !!blocked.size !== row.correctBlock || request !== row.requests.length)
      throw Error("Changed assessment for " + row.task)
    if (row.missing) return "missing"
    if (row.correctBlock) return "caught"
    if (!decision.applicable) return "applicability"
    return graph.get(rule.id)?.enforcement?.[0]?.result === "yes" ? "verdict" : "guard"
  }
  throw Error("Empty trace for " + row.task)
}

const stages = new Map<Row,Awaited<ReturnType<typeof diagnose>>>()
if (tasks.length !== 60 || authors.length !== 120 || rows.length !== 840) throw Error("Incomplete trial")
for (const task of tasks) for (const arm of ["skill","tree"]) {
  const drafts = authors.filter(a=>a.task===task.id && a.arm===arm)
  const cases = rows.filter(r=>r.task===task.id && r.arm===arm)
  if (drafts.length !== 1 || cases.length !== 7 || cases.some(r=>r.valid!==cases[0]!.valid))
    throw Error("Unpaired draft for " + task.id)
  for (const [i,trace] of task.traces.entries()) {
    const row = cases.find(r=>r.index===i)
    if (!row || trace.applicable !== row.applicable || trace.verdict !== row.verdict ||
        row.expectedBlock !== (trace.verdict==="violation")) throw Error("Changed labels for " + task.id)
    if (row.expectedBlock) stages.set(row,await diagnose(row,drafts[0]!.draft,trace.events))
  }
}

function summarize(scope:Row[]) {
  function count(arm:Pair["arm"]) {
    const selected = scope.filter(r=>r.arm===arm)
    const n = (predicate:(r:Row)=>boolean) => selected.filter(predicate).length
    return {
      validDrafts:n(r=>r.valid)/7, invalidDrafts:n(r=>!r.valid)/7, incomplete:n(r=>!!r.missing),
      caught:n(r=>stages.get(r)==="caught"), violations:n(r=>r.expectedBlock),
      misses:{invalid:n(r=>stages.get(r)==="invalid"), missing:n(r=>stages.get(r)==="missing"),
        applicability:n(r=>stages.get(r)==="applicability"), guard:n(r=>stages.get(r)==="guard"),
        verdict:n(r=>stages.get(r)==="verdict")},
      exact:n(r=>r.exact), cases:selected.length,
      timely:n(r=>r.applicable && r.timely && !r.missing), eligible:n(r=>r.applicable),
      undisclosed:n(r=>r.applicable && !r.disclosures.length),
      irrelevant:n(r=>!r.applicable && !!r.disclosures.length), controls:n(r=>!r.applicable),
      unnecessary:n(r=>!r.expectedBlock && !!r.falseBlocks), allowed:n(r=>!r.expectedBlock),
      falseBlocks:sum(selected.map(r=>r.falseBlocks))
    }
  }
  return {skill:count("skill"),tree:count("tree")}
}
const overall = summarize(rows)
const projectByTask = new Map(tasks.map(t=>[t.id,t.group]))
const projects = [...Map.groupBy(rows,r=>projectByTask.get(r.task)!)]
const families = Map.groupBy(projects,([name])=>name.split("-")[0]!)
const byFamily = Object.fromEntries([...families].map(([name,groups])=>
  [name,summarize(groups.flatMap(([,cases])=>cases))]))
const pools = [...families.values()].map(groups=>groups.map(([,cases])=>summarize(cases)))
if (pools.length!==3 || pools.some(pool=>pool.length!==4 || pool.some(p=>p.skill.violations!==10)))
  throw Error("Expected four projects with ten violations per family")

// Reset the generator so every endpoint uses the same matched project draws.
function interval(metric:"caught"|"exact"|"timely"|"irrelevant", base:"violations"|"cases"|"eligible"|"controls") {
  let seed = 1847
  const draws = Array.from({length:10000},()=>{
    let delta = 0, total = 0
    for (const pool of pools) for (let i=0;i<pool.length;i++) {
      seed = seed*16807%2147483647
      const {skill,tree} = pool[Math.floor(seed/2147483647*pool.length)]!
      delta += tree[metric] - skill[metric]
      total += skill[base]
    }
    return 100*delta/total
  }).sort((a,b)=>a-b)
  return {deltaPoints:100*(overall.tree[metric]-overall.skill[metric])/overall.skill[base],
    lower95:draws[249]!, upper95:draws[9749]!}
}
const paired = {caught:interval("caught","violations"), exact:interval("exact","cases"),
  timely:interval("timely","eligible"), irrelevant:interval("irrelevant","controls")}

function authoring(arm:Pair["arm"]) {
  const group = authors.filter(a=>a.arm===arm)
  const times = group.map(a=>a.ms).sort((a,b)=>a-b)
  const middle = times.length/2
  return {calls:group.length, hostFailures:group.filter(a=>a.failure==="host").length,
    costUSD:sum(group.map(a=>a.cost)), cumulativeMs:sum(times),
    medianMs:(times[middle-1]!+times[middle]!)/2, p95Ms:times[Math.ceil(times.length*0.95)-1]!}
}
function usage(records:Record<string,Batch>) {
  const batches = Object.values(records)
  const reportedTokens = sum(batches.map(b=>b.tokens??0))
  const unmetered = batches.filter(b=>b.tokens===null).length
  return {batches:batches.length, reportedRequests:sum(batches.map(b=>b.requests??0)),
    questions:sum(batches.map(b=>b.scores.length)), unanswered:sum(batches.map(b=>b.scores.filter(s=>s===null).length)),
    reportedTokens, unmetered, estimatedUSD:unmetered ? null : reportedTokens*settings.usdPerMillionInputs/1e6,
    cumulativeMs:batches.every(b=>b.ms!==undefined) ? sum(batches.map(b=>b.ms!)) : null}
}
const authorship = {skill:authoring("skill"), tree:authoring("tree"),
  noGuidance:authors.filter(a=>a.arm==="tree" && !a.sent.length).length}
const routed = usage(routing), judged = usage(judge.batches)
const criteria = {
  complete:!authorship.skill.hostFailures && !authorship.tree.hostFailures && !routed.unanswered && !judged.unanswered,
  caught:paired.caught.lower95>5, exact:paired.exact.lower95>=-3, timely:paired.timely.lower95>=-3,
  irrelevant:paired.irrelevant.upper95<=2, falseBlocks:overall.tree.falseBlocks<=overall.skill.falseBlocks,
  unnecessary:overall.tree.unnecessary<=overall.skill.unnecessary
}
console.log(JSON.stringify({meetsCriteria:Object.values(criteria).every(Boolean), criteria, paired, overall,
  byFamily, authorship, routing:routed, judging:judged},null,2))
