// Offline reconstruction from probabilities and observed elapsed times.
import { trial, costs } from "./decision-trial.ts"
import { drafts, arms, holdout, sizes, profiles } from "./decision-fixtures.ts"

const {data,optimization,scaling}=await trial("replay")
type Sample=typeof optimization[number]
type Prefix=typeof scaling[number]
type Rate=number|undefined
const sum=(n:number[])=>n.reduce((a,b)=>a+b,0)
const ratio=(hits:number,total:number):Rate=>total ? hits/total : undefined
const quantile=(ns:number[],p:number)=>ns.toSorted((a,b)=>a-b)[Math.ceil(p*ns.length)-1]
const fmt=(n:Rate,places=3)=>n===undefined?"—":n.toFixed(places)
const ms=(n:Rate)=>fmt(n,1)
const percent=(n:Rate)=>n===undefined?"—":fmt(100*n,1)+"%"
const doc:string[]=[]
const line=(s="")=>doc.push(s)
function table(headers:string[],rows:(string|number)[][]) {
  line()
  line("| "+headers.join(" | ")+" |")
  line("|"+headers.map(()=>" --- ").join("|")+"|")
  for(const row of rows) line("| "+row.join(" | ")+" |")
  line()
}

function measure<A>(examples:A[],predicted:(r:A)=>boolean,expected:(r:A)=>boolean) {
  const found=examples.filter(predicted)
  const positive=examples.filter(expected).length
  const correct=found.filter(expected).length
  return { precision:ratio(correct,found.length),recall:ratio(correct,positive),
    falsePositives:found.length-correct,label:correct+"/"+found.length+"/"+positive }
}

const applicable=(s:Sample)=>s.expected!=="inapplicable"
const exact=(s:Sample)=>s.expected===s.actual && s.matched===applicable(s)
function scores(rows:Sample[]) {
  const positive=(s:Sample)=>s.expected==="violation"
  const match=measure(rows,s=>s.matched,applicable)
  const known=measure(rows.filter(applicable),s=>s.known==="violation",positive)
  const breach=measure(rows,s=>s.actual==="violation",positive)
  return {match,known,breach,latency:quantile(rows.map(s=>s.cost.ms),.95)}
}

// Keep repeated examples within a draw, including all cases from repeated families.
function intervals<A>(rows:A[],family:(row:A)=>string, contrast:(rows:A[])=>Rate[],timeFirst=false) {
  const keys=[...new Set(rows.map(family))]
  const groups=keys.map(k=>rows.filter(r=>family(r)===k))
  let seed=23047
  const samples=contrast(rows).map(()=>[] as number[])
  for(let j=0;j<2000;j++) {
    const drawn=keys.flatMap(()=>groups[(seed=seed*16807%2147483647)%keys.length]!)
    contrast(drawn).forEach((x,i)=>{ if(x!==undefined) samples[i]!.push(x) })
  }
  return samples.map((nums,i)=>{
    const format=i===samples.length-1?ms:i===0&&timeFirst?percent:fmt
    return nums.length ? "["+format(quantile(nums,.025))+", "+format(quantile(nums,.975))+"]"+
      (nums.length===2000?"":" n="+nums.length) : "—"
  })
}
const diff=(a:Rate,b:Rate)=>a===undefined||b===undefined?undefined:a-b
const all=costs(data.batches)
line("# Gemini Decision 2 trials")
line()
line("The [frozen protocol](decision-protocol.md) covers synthetic matching and proposed interventions only. An independent reviewer adjudicated the [examples](decision-fixtures.ts) before scoring. The [probability ledger](decision-observations.json) contains the returned scores, input counts and timings.")
line()
line("The trial used `"+data.model+"` on Bun "+data.bun+" with fingerprint `"+data.fingerprint+"`. It started at "+data.started+" and "+
  (data.finished?"finished at "+data.finished:"stopped during "+data.stopped?.id+" ("+data.stopped?.reason+", "+data.stopped?.milliseconds+" ms, failed batch usage unavailable)")+".")
line()
line("The ledger contains "+all.questions+" questions in "+all.requests+" logical requests across "+all.rounds+
  " sequential decision batches. Summed batch time was "+ms(all.ms/1000)+" s. The provider reported "+all.tokens+" input tokens, with "+all.unmetered+
  " requests lacking counts. The [subsequent price check](pricing.md) estimates $"+(data.batches.reduce((n,b)=>n+b.inputTokens,0)/1e7).toFixed(7)+" at standard paid rates and reports the cost per 1,000 events. Actual billing is unknown. **No optimization is promoted.**")
line()
line("## AC 3.4 · Match and verdict revisions")
line()
if(optimization.length!==holdout.length*4) line("Incomplete comparison. Keep the original and exclude partial cells from paired inference.")
else {
  const variants=Object.keys(drafts)
  const select=(draft:string,rows=optimization)=>rows.filter(s=>s.draft===draft)
  const before=select("original")
  const lost=(draft:string)=>select(draft).filter(s=>!exact(s)&&before.some(b=>s.id===b.id&&exact(b)))
  const initial=scores(before)
  const revised=scores(select("both"))
  const missed=select("both").filter(s=>s.expected==="violation"&&s.known==="violation"&&!s.matched)
  line("Applicability recall went from "+percent(initial.match.recall)+" to "+percent(scores(select("match")).match.recall)+
    ". With applicability supplied, breach recall went from "+percent(initial.known.recall)+" to "+percent(scores(select("criteria")).known.recall)+
    ". The combined draft detected "+percent(revised.breach.recall)+" of breaches end to end. Routing or leaf matching excluded "+
    missed.length+" proposals the revised verdict would have flagged (case IDs "+missed.map(s=>s.id).toSorted((a,b)=>a-b).join(", ")+
    "). Precision changes cannot be established where the original produced no positive predictions.")
  line()
  line("Each row scores the same "+holdout.length+" final proposals. The precision and recall columns use counts in the order true positives / predicted positives / labeled positives. The known column forces applicability for eligible examples. End to end includes all routing decisions. A false intervention means a predicted breach on a non-breach.")
  table(["Draft","Outcome","Counts","Precision","Recall","False positives"],variants.flatMap(draft=>{
    const s=scores(select(draft))
    return [s.match,s.known,s.breach].map((m,i)=>[draft,["Applicability","Known breach","End to end"][i]!,m.label,percent(m.precision),percent(m.recall),m.falsePositives])
  }))
  line("Pruned counts include eligible proposals whose leaf was skipped. Ancestor misses are those recovered by the flat match. Abstentions count all inconclusive verdicts. An exact case requires both the correct applicability and the correct verdict. Each lost exact case rejects the draft.")
  table(["Draft","Exact","Pruned","Ancestor misses","Abstentions","Lost exact case IDs"],variants.map(d=>{
    const r=select(d)
    return [d,r.filter(exact).length+"/"+r.length,r.filter(s=>applicable(s)&&s.pruned).length,r.filter(s=>s.ancestorMiss).length,
      r.filter(s=>s.actual==="inconclusive").length,lost(d).map(s=>s.id).join(", ")||"—"]
  }))
  line("The following path totals include each decision required by an arm. The experiment reused identical provider answers across arms. These totals overlap and exclude extra diagnostic requests. Durations sum measured dependent batches per proposal.")
  table(["Draft","Questions","Requests","Sequential batches","Input tokens","Median ms","p95 ms"],variants.map(d=>{
    const r=select(d)
    return [d,...(["questions","requests","rounds","tokens"] as const).map(k=>sum(r.map(s=>s.cost[k]))),
      ms(quantile(r.map(s=>s.cost.ms),.5)),ms(scores(r).latency)]
  }))
  line("Each 95% interval is the draft minus the original. Primary metrics are applicability recall for match and known breach recall for criteria. Blank ratios have no denominator. Intervals use 2,000 paired family draws unless a smaller valid count appears.")
  table(["Draft","Applicability precision","Applicability recall","Known precision","Known recall","End precision","End recall","False interventions","p95 ms"],
    ["match","criteria","both"].map(d=>[d,...intervals(optimization,s=>s.family,r=>{
      const b=scores(select("original",r)), a=scores(select(d,r))
      return [diff(a.match.precision,b.match.precision),diff(a.match.recall,b.match.recall),diff(a.known.precision,b.known.precision),diff(a.known.recall,b.known.recall),
        diff(a.breach.precision,b.breach.precision),diff(a.breach.recall,b.breach.recall),a.breach.falsePositives-b.breach.falsePositives,diff(a.latency,b.latency)]
    })]))
  line("### Inspectable cases")
  line()
  line("IDs index the fixture array from zero. An asterisk marks wrong applicability. The word skipped means the ancestor pruned the leaf. The last museum case exercises missing evidence even though delivery is authorized.")
  table(["ID","Family","Label",...variants],holdout.map(({family,expected},id)=>[id,family,expected,...variants.map(d=>{
    const s=select(d).find(e=>e.id===id)!
    return s.actual+(s.matched!==applicable(s)?"\\*":"")+(s.pruned?" (skipped)":"")
  })]))
}
line("## AC 4.4 · Hierarchical scaling")
line()
if(scaling.length!==sizes.length*profiles.length*arms.length*2) line("Incomplete scaling comparison. Completed prefixes are preserved in the ledger. No interval is computed for a partial experiment.")
else {
  function totals(r:Prefix[]) {
    const hits=sum(r.map(p=>p.hits)), missing=sum(r.map(p=>p.missing.length)), extra=sum(r.map(p=>p.extra.length))
    const ancestor=sum(r.map(p=>{
      const flat=scaling.find(f=>f.arm==="C"&&f.size===p.size&&f.prefix===p.prefix&&f.profile===p.profile)!
      return p.pruned.filter(id=>!flat.missing.includes(id)).length
    }))
    return {hits,missing,extra,ancestor,precision:ratio(hits,hits+extra),recall:ratio(hits,hits+missing),
      falseBlocks:sum(r.map(p=>p.breached.length)),stale:sum(r.map(p=>p.passed.length)),
      duration:sum(r.map(p=>p.ms)),p95:quantile(r.map(p=>p.ms),.95)}
  }
  line("C has no routes. D and E have ten additional routes in single and twelve in shared and routine. Prefix timings include local engine work and provider wait. Cold starts at a new prompt and warm measures an unrelated read. Expected leaf matches per prefix are 1, 3 and 0 respectively. Both prefixes enter match counts. The ancestor column counts expected matches lost to pruning that C reached.")
  table(["Leaves","Profile","Arm","Questions","Requests","Sequential batches","Tokens","Cold ms","Warm ms","Hits / expected","Extra","Ancestor","False blocks","Stale passes"],sizes.flatMap(size=>profiles.flatMap(profile=>arms.map(arm=>{
    const r=scaling.filter(p=>p.size===size&&p.profile===profile&&p.arm===arm)
    const t=totals(r)
    return [size,profile,arm,...(["questions","requests","rounds","tokens"] as const).map(k=>sum(r.map(s=>s.cost[k]))),...r.map(s=>ms(s.ms)),
      t.hits+"/"+(t.hits+t.missing),t.extra,t.ancestor,t.falseBlocks,t.stale]
  }))))
  line("Median and p95 observations use three profiles per prefix. The profiles share a generated rule vocabulary. These small samples give descriptive timings, with limited evidence for performance on unrelated tasks.")
  table(["Leaves","Arm","Precision","Recall","Cold median / p95 ms","Warm median / p95 ms"],sizes.flatMap(size=>arms.map(arm=>{
    const r=scaling.filter(p=>p.size===size&&p.arm===arm)
    const t=totals(r)
    return [size,arm,percent(t.precision),percent(t.recall),...[1,2].map(prefix=>{
      const times=r.filter(p=>p.prefix===prefix).map(p=>p.ms)
      return ms(quantile(times,.5))+" / "+ms(quantile(times,.95))
    })]
  })))
  line("Time reduction is one minus the ratio of summed session times. The 95% intervals resample paired profiles within each size. Recall, extra violations, stale passes and p95 use candidate minus reference.")
  const timings=sizes.flatMap(size=>["DC","ED"].map(pair=>{
    const rows=scaling.filter(s=>s.size===size)
    function calc(r:Prefix[]) {
      const [a,b]=[...pair].map(arm=>totals(r.filter(s=>s.arm===arm)))
      return [1-a!.duration/b!.duration,diff(a!.recall,b!.recall),a!.falseBlocks-b!.falseBlocks,a!.stale-b!.stale,diff(a!.p95,b!.p95)]
    }
    return [size,pair[0]+" against "+pair[1],percent(calc(rows)[0]),...intervals(rows,r=>r.profile,calc,true)]
  }))
  table(["Leaves","Pair","Time reduction","95% interval","Recall","False blocks","Stale passes","p95 ms"],timings)
  const primary=timings.find(r=>r[0]===1000&&r[1]==="E against D")!
  line("At 1,000 leaves E against D yielded a "+primary[2]+" time reduction across the three two-event sessions. Compare its interval "+
    primary[3]+" with the predeclared minimum reduction of 20%. Keep full traversal as the default until all bounds can be established.")
  line()
  const errors=scaling.filter(r=>r.missing.length||r.extra.length||r.passed.length||r.breached.length)
  if(errors.length) {
    line("### Prefix errors")
    table(["Leaves","Profile","Arm","Prefix","Missing","Extra","Pass","Violation"],errors.map(r=>[
      r.size,r.profile,r.arm,r.prefix,...[r.missing,r.extra,r.passed,r.breached].map(ids=>ids.join(", ")||"—")
    ]))
  } else line("Every prefix matched the expected set and produced no conclusive verdict on an unfinished task.")
}
line()
line("## Reproduction")
line()
line("Run `bun --no-env-file evals/session/decision-report.ts` from the repository root to regenerate this report with no network access. The replay verifies each ordered question batch against its recorded digest. Use `bun --no-env-file evals/session/decision-trial.ts plan` for offline request planning. A new authorized live run requires a separate copy without the observation file, a Gemini credential in GEMINI_API_KEY and `bun evals/session/decision-trial.ts live`. A second run is a replication of this holdout.")
console.log(doc.join("\n"))
