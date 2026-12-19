// Isolated pre-adoption check for the two proposed enforcement leaves.
import { Schema } from "effect"
import { model, url } from "../../../incremental-plan.ts"
import { exercise, preflight, type Check } from "../../../regression/journeys.ts"
import { loadRules, parseRule, hash } from "../../../../../session/rules.ts"
import { Suite, verifyTraces } from "../../../../../session/learning-store.ts"
import { replay, type Suites } from "../../../../../session/replay.ts"
import { cases, withoutEnforcement } from "../cases.ts"
import { claims, comparison, journeys } from "../journeys.ts"
import { development, fresh, scenarios } from "./plan.ts"
import { ablations, followup } from "./followup.ts"
import { unseen } from "./quant.ts"
import { expand } from "../repair/split.ts"
import { recorded, here } from "../../decision.ts"

const additions = ["eval-enforcement","eval-prevention","eval-repair"]
const prior = (await loadRules()).filter(r=>!additions.includes(r.id))
const rules = [...prior]
for(const id of additions) rules.push(parseRule(id,await Bun.file(import.meta.dir+"/../repair/proposed/"+id+".md").text()))
rules.sort((a,b)=>a.id<b.id?-1:1)
const panels = [...scenarios(development), ...scenarios(fresh), ...ablations,...followup,...unseen].map(c=>c.journey)
const dev = [...journeys, ... (await Promise.all(["unseen","second","third","holdout","confirmation"].map(cases))).flat()]
const errors=await preflight(rules,[...dev.map(expand),...panels],[claims,comparison])
if(errors.length) throw Error(errors.join("\n"))
const names=["reduced","confirmation-scores","examples","contrast/review","contrast/scores","repair/split","repair/retry","repair/reserve","repair/existing"]
const cache=Object.assign({},...await Promise.all(names.map(n=>Bun.file(here("evaluation/"+n+".json")).json())))
const capture=await recorded("evaluation/contrast/joint")
const ask:typeof capture=(evidence,questions)=>{
  const key=hash(JSON.stringify({model,url,evidence,questions}))
  return cache[key]?.scores ?? capture(evidence,questions)
}
for(const set of [dev,panels]){
  const before:Check[]=[],after:Check[]=[]
  for(let i=0;i<set.length;i+=5){
    const subset=set.slice(i,i+5)
    const process=async (candidate:boolean)=>Promise.all(subset.map(t=>set===dev ?
      exercise(candidate?rules:prior,[candidate?expand(t):withoutEnforcement(t)],ask,model) :
      exercise(candidate?rules:prior,[t],ask,hash(url+" "+model),true,"codex",new Map())))
    before.push(...(await process(false)).flat())
    after.push(...(await process(true)).flat())
  }
  const byKey=new Map(before.map(row=>[row.key,row]))
  const lost=[],missed=[],gained=[]
  for(const row of after){
    const old=byKey.get(row.key)
    if(old && row.expected===old.expected){
      if(old.input!==row.input){
        // An additional stop may only extend the original common prefix.
        const t=set.find(t=>row.key.startsWith(t.id+" #"))!
        const prefix=withoutEnforcement(t).steps.map(s=>s.event)
        if(!Bun.deepEquals(prefix,expand(t).steps.slice(0,prefix.length).map(s=>s.event))) throw Error("Unpaired "+row.key)
      }
      byKey.delete(row.key)
      if(row.actual!==row.expected && old.actual===old.expected)lost.push(row.key)
      if(row.actual===row.expected && old.actual!==old.expected)gained.push(row.key)
    }
    if(row.actual!==row.expected)missed.push(row.key+" "+row.actual)
  }
  if([...byKey].some(([key])=>!key.endsWith(" host block") && !key.endsWith(" host guidance"))) throw Error("Unpaired checkpoints")
  console.log(set===dev?"Prior":"Contrast",set.length,{lost,missed,gained,unpaired:[...byKey.keys()]})
  if(lost.length) process.exitCode=1
}
const suites:Suites=new Map()
for(const rule of prior)if(rule.criteria){
  const traces=Schema.decodeUnknownSync(Suite)(await Bun.file(".lint-anything/examples/session/"+rule.id+".json").json())
  verifyTraces(traces)
  suites.set(rule.id,traces)
}
const before=await replay(prior,suites,ask,[],"Active")
await replay(rules,suites,ask,[],"Proposed",{before})
