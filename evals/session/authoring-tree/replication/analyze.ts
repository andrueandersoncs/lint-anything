// One matched task supplies one observation. Never pool the pilot or treat
// the seven conversations for a shared draft as seven independent samples.
import { here, schedule, strata, tasks } from "./tasks.ts"

type Arm = "skill" | "tree"
type Row = {
  task:string; arm:Arm; index:number; exact:boolean; applicable:boolean; timely:boolean
  expectedBlock:boolean; correctBlock:boolean; falseBlocks:number
  disclosures:number[]; missing:number; valid:boolean; verdict:string; actual:string|null
}
type Pair = {id:string; difference:number}
type Author = {task:string; arm:Arm; cost:number; failure?:string; sent:string[]; model:string}
type Usage = {tokens:number|null; requests:number|null; scores:(number|null)[]}
const rows:Row[] = [], authors:Author[] = [], routing:Usage[] = [], judging:Usage[] = []
const pairs = new Map<string,number>()
const sum = (arr:number[]) => arr.reduce((n,e)=>n+e,0)
const mean = (arr:number[]) => sum(arr)/arr.length
const arms = ["skill","tree"] as const
for (const group of schedule) {
  const folder = here("data/" + group + "/")
  const read = (name:string) => Bun.file(folder + name + ".json").json()
  const results:{rows:Row[];pairs:Pair[]} = await read("results")
  const drafts:Author[] = await read("authors")
  const records = tasks.filter(t=>t.group===group)
  if (results.rows.length !== 140 || results.pairs.length !== 10 || drafts.length !== 20)
    throw Error("Incomplete " + group)
  for (const t of records) {
    const counts = arms.map(arm => {
      const relevant = results.rows.filter(r=>r.task===t.id && r.arm===arm)
      if (drafts.filter(a=>a.task===t.id && a.arm===arm).length!==1 ||
        !t.traces.every((trace,i)=>relevant.some(r=>r.index===i && trace.applicable===r.applicable &&
          trace.verdict===r.verdict))) throw Error("Unpaired " + t.id)
      return relevant.filter(r=>r.exact).length
    })
    const difference = counts[1]! - counts[0]!
    const paired = results.pairs.find(p=>p.id===t.id)
    if (!paired || Math.abs(paired.difference - difference/7)>1e-9) throw Error(t.id)
    pairs.set(t.id,difference)
  }
  judging.push(...Object.values<Usage>((await read("judge")).batches))
  routing.push(...Object.values<Usage>(await read("routing")))
  rows.push(...results.rows)
  authors.push(...drafts)
}

function performance(scope:Row[]) {
  function summarize(arm:Arm) {
    const selected = scope.filter(r=>r.arm===arm)
    const count = (f:(r:Row)=>boolean) => selected.filter(f).length
    return {
      exact:count(r=>r.exact), total:selected.length, validDrafts:count(r=>r.valid)/7,
      timely:count(r=>r.applicable && r.timely), eligible:count(r=>r.applicable),
      irrelevant:count(r=>!r.applicable && r.disclosures.length>0), controls:count(r=>!r.applicable),
      caught:count(r=>r.correctBlock), violations:count(r=>r.expectedBlock),
      unnecessary:count(r=>!r.expectedBlock && r.falseBlocks>0), allowed:count(r=>!r.expectedBlock),
      falseBlocks:sum(selected.map(r=>r.falseBlocks)),
      passes:count(r=>r.verdict==="pass" && r.actual==="pass"),
      falsePasses:count(r=>r.verdict!=="pass" && r.actual==="pass"),
      incomplete:count(r=>r.missing>0)
    }
  }
  return {skill:summarize("skill"),tree:summarize("tree")}
}
function interval(pools:number[][]) {
  let seed=23047
  const draws = Array.from({length:10000},()=>{
    let total=0
    for (const pool of pools) for (let i=0;i<pool.length;i++) {
      seed = seed*16807%2147483647
      total += pool[Math.floor(seed/2147483647*pool.length)]!
    }
    return 100*total/(7*tasks.length)
  }).sort((a,b)=>a-b)
  return [draws[249]!,draws[9749]!]
}
function usage(items:Usage[]) {
  return {
    batches:items.length, reportedRequests:sum(items.map(i=>i.requests??0)),
    tokens:sum(items.map(i=>i.tokens??0)),
    unmetered:items.filter(i=>i.tokens===null || i.requests===null).length,
    unanswered:sum(items.map(i=>i.scores.filter(v=>v===null).length))
  }
}
const diff = tasks.map(t=>pairs.get(t.id)!)
const groups = strata.map(s=>s.groups.map(group=>
  sum(tasks.filter(t=>t.group===group).map(t=>pairs.get(t.id)!))))
const taskCI = interval([diff]), groupCI = interval(groups)
const overall = performance(rows)
const hostFailures = authors.filter(a=>a.failure==="host").length
const complete = !hostFailures && !usage(judging).unanswered && !usage(routing).unanswered
const summary = {
  tasks:pairs.size, deltaPoints:100*mean(diff)/7, taskCI, groupCI,
  improved:diff.filter(d=>d>0).length, tied:diff.filter(d=>!d).length, regressed:diff.filter(d=>d<0).length,
  meetsCriteria:complete && taskCI[0]!>0 && groupCI[0]!>0 &&
    overall.tree.irrelevant<=overall.skill.irrelevant && overall.tree.unnecessary<=overall.skill.unnecessary &&
    overall.tree.falseBlocks<=overall.skill.falseBlocks,
  overall,
  byType:Object.fromEntries(strata.map(({name})=>[name,performance(rows.filter(r=>r.task.startsWith(name+"-")))])),
  groupPoints:Object.fromEntries(strata.flatMap((s,i)=>s.groups.map((name,j)=>[name,groups[i]![j]!*100/70]))),
  authoring:{calls:authors.length, hostFailures, costUSD:sum(authors.map(a=>a.cost)),
    noGuidance:authors.filter(a=>a.arm==="tree" && !a.sent.length).length},
  routing:usage(routing), judging:usage(judging)
}
console.log(JSON.stringify(summary,null,2))
