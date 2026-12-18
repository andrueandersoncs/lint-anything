// Offline only. Importing the study replays all provider questions and hook decisions.
import { data, make, orders, type Row } from "./branch-live.ts"
import { random, type Arm } from "./incremental-plan.ts"

const sum = (xs:number[]) => xs.reduce((x,y) => x+y,0)
const q = (xs:number[], p:number) => xs.toSorted((a,b)=>a-b)[Math.ceil(xs.length*p)-1]!
const rows = (arm:Arm) => data.rows.filter(r=>r.arm===arm)
const paired = orders.map((order,i) => {
  const one = (arm:Arm) => {
    const obs = rows(arm).filter(r=>r.i===i)
    if (obs.length!==5 || obs.some((r,j)=>r.prefix!==j || r.ms<=0)) throw Error("Incomplete subject")
    return {times:obs.map(r=>r.ms),tokens:sum(obs.flatMap(r=>r.batches.map(b=>b.tokens)))}
  }
  return {order,D:one("D"),E:one("E")}
})
function measure(sample:typeof paired,arm:Arm) {
  const times=sample.flatMap(s=>s[arm].times)
  const tokens=sum(sample.map(s=>s[arm].tokens))
  return {time:sum(times),p95:q(times,.95),median:q(times,.5),tokens,cost:tokens/1e4/times.length}
}
function compare(sample:typeof paired) {
  const d=measure(sample,"D"),e=measure(sample,"E")
  return {gain:100*(1-e.time/d.time),tail:e.p95-d.p95,cost:e.cost-d.cost}
}
const obs=compare(paired)
const draw=random(51817)
const strata=["DE","ED"].map(order=>paired.filter(p=>p.order===order))
const resampled=Array.from({length:10000},()=>compare(strata.flatMap(g=>g.map(()=>g[draw(g.length)]!))))
const bounds=(name:keyof typeof obs)=>{
  const values=resampled.map(s=>s[name])
  return [q(values,.025),q(values,.975)] as const
}
const [lo,hi]=bounds("gain"), [pl,ph]=bounds("tail"), [cl,ch]=bounds("cost")
const f=(n:number)=>n.toFixed(1)
const usd=(n:number)=>(n<0?"−":"")+"$"+Math.abs(n).toFixed(3)
const need = (r: Row) => [...make(r.i).ids,...(r.prefix===4?["verify"]:[])]
const changed = rows("D").filter((d,i)=>d.digest!==rows("E")[i]!.digest).length
function totals(arm:Arm) {
  const a=rows(arm),b=a.flatMap(r=>r.batches),m=measure(paired,arm)
  const count=(match:boolean)=>sum(b.filter(x=>x.matches===match).map(x=>x.scores.length))
  const missing=sum(a.map(r=>need(r).filter(x=>!r.ids.includes(x)).length))
  const extra=sum(a.map(r=>r.ids.filter(x=>!need(r).includes(x)).length))
  return [a.filter(r=>r.exact).length, missing,extra,sum(a.map(r=>r.sent.length)),a.filter(r=>r.block||r.early.length).length,
    a.filter(r=>r.ms>=5000).length,count(true),count(false),sum(b.map(x=>x.requests)),m.tokens,usd(m.cost),
    (m.time/1000).toFixed(2),f(m.median),f(m.p95)]
}
const labels=["Exact assessments out of 100","Missing instructions out of 220","Extra applicable instructions",
  "Instructions sent out of 60","Unexpected decisions or blocks","Assessments at or above five seconds",
  "Matching questions","Other questions","Provider requests","Reported input tokens","Estimated cost per 1,000 assessments",
  "Total seconds","Median ms","95th percentile ms"]
const d=totals("D"),e=totals("E")
const passed=lo>=20 && ph<=500 && ch<=.01 && data.rows.every(r=>r.exact && r.ms<5000)
console.log(`# Incremental matching on overlapping branches

December 17, 2026 · Gemini Decision 2 · AC 4.1, 4.2 and 4.4

**${passed?"Passed":"Missed"} the [predeclared thresholds](branch-protocol.md) on this workload.** Across 20 paired subjects, incremental matching reduced total assessment time by ${f(obs.gain)}% (paired 95% interval ${f(lo)}% to ${f(hi)}%). The 95th percentile changed by ${f(obs.tail)} ms (${f(pl)} to ${f(ph)} ms). Estimated cost per 1,000 assessments changed by ${usd(obs.cost)} (${usd(cl)} to ${usd(ch)}). The required lower bound was 20% for time saved. The maximum upper bounds were +500 ms for tail latency and +$0.01 for cost.

| Measure | Full traversal | Incremental |
| --- | ---: | ---: |
${labels.map((label,i)=>`| ${label} | ${d[i]} | ${e[i]} |`).join("\n")}

Two named instructions applied from the first prompt through a read and an edit. A third instruction shared by both parents was due only after the edit succeeded. The arms differed in ${changed} of 100 paired assessment outputs. The comparison includes applicable IDs, disclosure, verdicts, resolutions and hook replies. Each subject used a new task and a graph of three roots, 90 module rules and one verification rule. No coding model, tool execution or startup time enters this measurement.

| Prefix | Exact of 20, full / incremental | Median ms, full / incremental | Match questions, full / incremental |
| --- | ---: | ---: | ---: |
${["Request from user","Proposed read","Successful read","Proposed edit","Successful edit"].map((name,i)=>{
  const byArm=(fn:(rows:Row[])=>number|string)=>(["D","E"] as const).map(a=>fn(rows(a).filter(r=>r.prefix===i))).join(" / ")
  return `| ${name} | ${byArm(rs=>rs.filter(r=>r.exact).length)} | ${byArm(rs=>f(q(rs.map(r=>r.ms),.5)))} | ${byArm(rs=>sum(rs.flatMap(r=>r.batches.filter(b=>b.matches).map(b=>b.scores.length))))} |`
}).join("\n")}

Run \`bun --no-env-file evals/session/branch-report.ts\` to reconstruct the [ledger](branch-live.json) without sending a request. The replay checks every ordered request digest and score count, recomputes each output, then resamples whole paired subjects 10,000 times within order. Timing and token counts are recorded observations. Cost uses the [study assumption](pricing.md) of $0.10 per million input tokens and excludes coding agents and account-specific billing.

These examples use explicit module IDs, declared evidence and successful tool results. See the [installed comparisons](branches.md) for withdrawals, conflicts, uncertainty and host behavior and the [earlier experiments](incremental.md) for missed targets and a deadline failure. The new comparison leaves those results intact.`)
