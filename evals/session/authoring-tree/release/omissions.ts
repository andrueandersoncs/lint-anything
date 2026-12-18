// Explain each omitted mandatory instruction using the very same holdout scores.
// The review cache is private to this run and the provider is disabled.
import { matches, type Match } from "../../../../session/engine.ts"
import { reviewCompatibility, withCompatibility } from "../../../../session/compatibility.ts"
import { selectGuidance } from "../../../../session/guidance.ts"
import { model } from "../../incremental-plan.ts"
import { live, recorded } from "../decision.ts"
import { corpus } from "./install.ts"
import cases from "./holdout.json"
import observed from "./holdout-candidate.json"

if(live)throw Error("Only recorded decisions are allowed")
const rules=await corpus()
const rule=(id:string)=>rules.find(r=>r.id===id)!
const ask=withCompatibility(await recorded("release/holdout-scores"),model,new Map())
if(await reviewCompatibility(rules,ask)!==observed.approval)throw Error("Review changed")
for(const {id,prompt} of cases) {
  const graph=new Map<string,Match>()
  const priorities=new Map<string,number>()
  const result=await matches(rules,[{kind:"prompt",text:prompt}],ask,{graph,priorities})
  const eligible=new Set(rules.filter(r=>r.body&&result.get(r.id)).map(r=>r.id))
  const chosen=selectGuidance(rules,eligible,k=>priorities.get(k)??0)
  const seen=observed.rows.find(row=>row.id===id)!
  if(!Bun.deepEquals([...chosen].sort(),seen.sent.toSorted()))throw Error("Different disclosure "+id)
  function why(key:string):string{
    const node=graph.get(key)!
    if(node.applicable){
      const ranked=rules.filter(r=>eligible.has(r.id))
        .sort((a,b)=>(priorities.get(b.id)??0)-(priorities.get(a.id)??0))
      const used=ranked.slice(0,ranked.findIndex(r=>r.id===key))
        .reduce((sum,r)=>sum+(chosen.has(r.id)?r.body.length:0),0)
      return "needs "+rule(key).body.length+" characters with "+(4000-used)+" left"
    }
    if(rule(key).parents&&!node.condition&&["pruned","unavailable"].includes(node.source))
      return rule(key).parents!.map(p=>why(p)).join(" / ")
    if(node.condition?.result==="no"||node.condition?.result==="unknown")
      return key+" entry condition "+node.condition.result
    if(node.compatible!==undefined&&node.compatible<.8)
      return key+" compatibility "+node.compatible.toFixed(3)
    return key+" "+node.reason+" "+node.score?.toFixed(3)
  }
  for(const key of seen.missing)console.log(id,key,why(key))
}
