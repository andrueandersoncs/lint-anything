// Offline. Resample whole subjects to keep both orders, the positive
// and negative examples and all host variants of a prompt together.
import assert from "node:assert/strict"
import type { Row as Hook } from "./context-cost-hooks.ts"
import type { Row as Verdict } from "./context-cost-verdict.ts"

type Sample={subject:number,baseline:boolean,ms:number,requests:number,tokens:number}
const total=(a:number[])=>a.reduce((n,x)=>n+x,0)
const avg=(a:number[])=>total(a)/a.length
function report(test:string,samples:Sample[]) {
  const a=samples.filter(s=>s.baseline), b=samples.filter(s=>!s.baseline)
  assert.equal(a.length,b.length)
  const sum=(rows:Sample[], key:"tokens"|"requests"|"ms")=>total(rows.map(r=>r[key]))
  const delta=(x:Sample[],y:Sample[])=> (sum(x,"ms")-sum(y,"ms"))/x.length
  const diffs=Array.from(new Set(a.map(s=>s.subject)),s=>
    delta(a.filter(x=>x.subject===s),b.filter(x=>x.subject===s)))
  let seed=23047
  const draw=()=>diffs[Math.floor((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32*diffs.length)]!
  const bootstrap=Array.from({length:10000},()=>avg(diffs.map(draw))).sort((x,y)=>x-y)
  const change=(key:"ms"|"tokens")=>100*(1-sum(b,key)/sum(a,key))
  const count=(key:"tokens"|"requests")=>[sum(a,key),sum(b,key)].join(" → ")
  return {test,pairs:a.length,requests:count("requests"),tokens:count("tokens"),
    "saved %":change("tokens").toFixed(2),"USD saved per 1k":((sum(a,"tokens")-sum(b,"tokens"))*1e-4/a.length).toFixed(5),
    "mean ms":[a,b].map(x=>(sum(x,"ms")/x.length).toFixed(2)).join(" → "),
    "ms saved":delta(a,b).toFixed(2),"95% interval":[bootstrap[249]!,bootstrap[9749]!].map(n=>n.toFixed(2)).join(" to "),
    "faster %":change("ms").toFixed(2)}
}
async function read<T>(name:string) {
  const ledger=await Bun.file(import.meta.dir+"/context-cost-"+name+".json").json()
  assert(ledger.finished && ledger.model==="gemini-decision-2")
  return ledger.rows as T[]
}
const out=[]
for(const variant of ["verdict","precise"]){
  const rows=await read<Verdict>(variant)
  for(const n of [1,40]) out.push(report(variant+" "+n,rows.filter(r=>r.count===n).map(r=>({
    subject:Math.floor(r.index/2),baseline:r.includeIds,ms:r.ms,tokens:r.tokens,requests:1
  }))))
}
for(const [source,rules] of [["hooks",2],["project",65]] as const){
  const rows=await read<Hook>(source)
  for (const changed of [false,true]) for(const full of [false,true]){
    const name=rules+" · "+(changed?"changed":"repeat")+(full?" sequence":" prompt")
    const group=rows.filter(r=>r.changed===changed)
    out.push(report(name,group.map(r=>{
      const steps=full?r.steps:r.steps.slice(-1)
      const requests=steps.flatMap(s=>s.requests)
      return {subject:r.index,baseline:!r.reuse,ms:total(steps.map(s=>s.ms)),tokens:total(requests.map(q=>q.tokens)),requests:requests.length}
    })))
  }
}
console.table(out)
