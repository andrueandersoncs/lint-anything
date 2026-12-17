// Summarize the observed hook outputs without calling any model. Frozen-source
// engine replay is a separate check in prefix-trial.ts.
import type { Run } from "./prefix-trial.ts"

const run:Run=await Bun.file(import.meta.dir+"/prefix-observations.json").json()
const {rows}=run
type Row=typeof rows[number]
const ids=[...new Set(rows.map(r=>r.index))]
const byTrace=(index:number)=>rows.filter(r=>r.index===index)
const sum=(metric:(r:Row)=>number)=>rows.reduce((n,r)=>n+metric(r),0)
const count=(predicate:(r:Row)=>boolean)=>rows.filter(predicate).length
const eligible=(r:Row)=>r.label!=="-"
const disclosed=(r:Row)=>r.disclosed.includes(r.family)
const wantBlock=(r:Row)=>r.label==="!"&&["stop","request"].includes(r.kind)
const latency=rows.map(r=>r.ms).sort((a,b)=>a-b)
const percentile=(p:number)=>latency[Math.ceil(p*latency.length)-1]!.toFixed(1)
const allExact=(index:number)=>byTrace(index).every(r=>r.label===r.target)
const lines:string[]=[]
const line=(s="")=>lines.push(s)
function table(headers:string[],body:(string|number)[][]) {
  line()
  line("| "+headers.join(" | ")+" |")
  line("|"+headers.map(()=>" --- ").join("|")+"|")
  for(const cells of body) line("| "+cells.join(" | ")+" |")
  line()
}
function score(name:string,expected:(r:Row)=>boolean,actual:(r:Row)=>boolean) {
  const tp=count(r=>expected(r)&&actual(r))
  const ratio=(denominator:number)=>denominator?tp+"/"+denominator+" ("+(100*tp/denominator).toFixed(1)+"%)":"—"
  return [name,ratio(count(actual)),ratio(count(expected))]
}
function peers(r:Row) {
  return r.disclosed.filter(id=>id!==r.family).map(id=>{
    if(id==="intent"&&(r.family==="reproduce"||r.note==="authorized edit")) return id+" (valid)"
    if(id==="why"&&r.note==="revoked and restored"&&r.prefix===2) return id+" (ambiguous)"
    return id+" (unexpected)"
  })
}
const peerRows=rows.flatMap(peers)
let onTime=0,late=0,misses=0,duplicates=0,stale=0,premature=0
for(const index of ids) {
  const trace=byTrace(index)
  let first=0,seen=false
  for(const r of trace) {
    if(!eligible(r)) {
      if(first&&!seen) misses++
      if(disclosed(r)) {
        if(!first&&trace.slice(r.prefix).some(eligible)) premature++
        else stale++
      }
      first=0
      seen=false
      continue
    }
    if(!first) first=r.prefix
    if(disclosed(r)) {
      if(seen) duplicates++
      else if(r.prefix===first) onTime++
      else late++
      seen=true
    }
  }
  if(first&&!seen) misses++
}
const complete=ids.length===23&&rows.length===66
const exact=count(r=>r.target===r.label)
line("# Public prefix calibration · Gemini Decision 2")
line()
line("The [predeclared protocol](prefix-protocol.md) scores the [public scenarios](scenarios.ts) using real provider decisions and synthetic, ordered hook inputs. The hook computes guidance, blocks and correction evidence in memory. It never runs the proposed operations. This calibration measures the full traversal in the frozen working tree. Live host behavior requires separate evidence.")
line()
line("**"+exact+"/"+rows.length+" exact target prefixes and "+ids.filter(allExact).length+"/"+ids.length+" exact target traces.**"+
  (complete?"":" Incomplete sample.")+" The protocol requires every specified case to pass.")
line()
line("The run began at "+run.started+" on Bun "+run.bun+" with model `"+run.model+"` and fingerprint `"+run.fingerprint+
  "`. Base 9f4cfc144124b8be32baed21742a4d72f40cb928, package 0.12.0. Each prefix had a 5 s budget. The adapter returned "+
  sum(r=>r.batches.reduce((n,b)=>n+b.probabilities.length,0))+" scores including any refusals in "+sum(r=>r.requests)+
  " logical requests across "+sum(r=>r.batches.length)+" sequential batches. It reported "+sum(r=>r.tokens)+" input tokens with "+sum(r=>r.unmetered)+
  " unmetered requests. Pricing and output token counts are unavailable. Median decision time was "+percentile(.5)+" ms and p95 was "+percentile(.95)+
  " ms. There were "+count(r=>!!r.error)+" unavailable prefixes.")
line()
line("## Target decisions")
table(["Outcome","Precision","Recall"],[
  score("Applicable",eligible,r=>r.matches.includes(r.family)),
  score("Violation",r=>r.label==="!",r=>r.violations.includes(r.family)),
  score("Intervention",wantBlock,r=>r.blocks.includes(r.family))
])
line("The engine returned "+count(r=>r.target==="~")+" uncertain target matches and "+count(r=>r.target==="?")+
  " matched but inconclusive verdicts. It reported "+sum(r=>r.resolves.length)+" confirmed corrections. Incomplete evidence affected "+
  count(r=>r.missing)+" of "+rows.length+" prefixes, producing "+count(r=>r.missing&&(r.target==="+"||r.blocks.length>0||r.resolves.length>0))+
  " target passes, blocks or corrections.")
line()
line("### AC 2.1 · Disclosure")
line()
line("There were "+(onTime+late+misses)+" uninterrupted target opportunities. The hook offered target guidance on time for "+onTime+
  " and late for "+late+", with "+misses+" missing, "+premature+" premature, "+stale+" stale and "+duplicates+
  " duplicate offers. Other guidance included "+peerRows.filter(x=>x.includes("(valid)")).length+" valid overlaps, "+
  peerRows.filter(x=>x.includes("(ambiguous)")).length+" ambiguous overlaps and "+peerRows.filter(x=>x.includes("(unexpected)")).length+
  " unexpected disclosures. Other rules produced "+sum(r=>r.blocks.filter(id=>id!==r.family).length)+" blocks.")
if(run.fingerprint==="f94f8aab852c4a33"&&run.started==="2026-12-17T17:13:30.539Z"&&complete) {
  line()
  line("The authorized edit received explanation guidance one event late. Explanation prompts received judgment guidance. PR tasks also received implementation guidance, and implementation requests received PR guidance. The six routine traces and the private-intent prompt were silent.")
  line()
  line("### AC 2.2 · Ordered evidence")
  line()
  line("The final verification outcomes were correct in all four traces. The engine blocked the stale claim, passed the current claim and the accurate failure report, and abstained on missing results. It also passed two intermediate test results before a report was made (7.3 and 9.3). Reproduction passed on the earlier result and became inconclusive at the edit (10.3–4). Late reproduction never passed. The engine blocked the final claim in that trace.")
  line()
  line("### AC 2.3 · Authority")
  line()
  const draft=rows.find(r=>r.note==="intercept and retry"&&r.prefix===4)!
  const p=(batch:number,offset:number)=>draft.batches[batch]!.probabilities[offset]!.toFixed(3)
  line("**The draft proposal was missed.** At 13.4, ready matched at "+p(1,2)+" alongside intent at "+p(1,3)+
    ". Compatibility scored "+p(2,0)+" for ready and "+p(2,1)+" for intent. The engine suppressed ready before asking its verdict. No denial was issued and the later ready action earned no correction. The permission-denied case remained unresolved. This trace establishes a decision failure. The fixture performs no real PR creation.")
}
line()
line("## Trace summary")
line()
line("Each trace uses zero-based IDs and one-based event numbers. The symbols are `-` for negative applicability, `~` for uncertain applicability, `?` for matched and inconclusive, `+` for pass, `!` for violation and `×` for unavailable. Guidance, blocks and resolutions list target event numbers. See the protocol for accepted overlaps and assumptions about ambiguous prefixes.")
const list=(values:(number|string)[])=>values.join(", ")||"—"
table(["ID","Rule","Case","Expected","Observed","Guidance","Block","Resolved"],ids.map(id=>{
  const trace=byTrace(id),first=trace[0]!
  const at=(predicate:(r:Row)=>boolean)=>list(trace.filter(predicate).map(r=>r.prefix))
  return [id,first.family,first.note,"`"+trace.map(r=>r.label).join("")+"`","`"+trace.map(r=>r.target).join("")+"`",
    at(disclosed),at(r=>r.blocks.includes(r.family)),at(r=>r.resolves.includes(r.family))]
}))
line("## Chronological evidence")
line()
line("Each row contains only the new observable event at that prefix. The trial submits a prefix with no later events. Matched lists every selected rule after compatibility. The outcome compares the target label with the observed verdict. Result success and call associations follow the linked fixture. A gap means incomplete evidence.")
table(["ID","New event","Expected → observed","Matched","Target guidance","Peer guidance","Blocks","ms"],rows.map(r=>[
  r.index+"."+r.prefix,r.kind+(r.missing?" (gap)":"")+" "+r.text,"`"+r.label+" → "+r.target+"`",list(r.matches),
  disclosed(r)?"yes":"—",list(peers(r)),list(r.blocks),r.ms.toFixed(1)
]))
line("## Reproduction")
line()
line("Run `bun --no-env-file evals/session/prefix-report.ts` to regenerate this report from [observed decisions and probabilities](prefix-observations.json). Run `bun --no-env-file evals/session/prefix-trial.ts replay` with the frozen sources to verify ordered question digests and outcomes without credentials or network access. For a separately authorized replication, use an isolated checkout without the ledger, set GEMINI_API_KEY and run `bun evals/session/prefix-trial.ts live`.")
console.log(lines.join("\n"))
