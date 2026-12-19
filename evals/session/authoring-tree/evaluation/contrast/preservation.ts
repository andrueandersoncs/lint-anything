import { evaluationGraph } from "../baseline.ts"
// Replay development failures before opening new families.
import { interval } from "./summary.ts"
import { hash } from "../../../../../session/rules.ts"
import { model, url } from "../../../incremental-plan.ts"
import { exercise, preflight, separate } from "../../../regression/journeys.ts"
import { cases, withoutEnforcement } from "../cases.ts"
import { claims, comparison, journeys } from "../journeys.ts"
import { archived, review } from "./graph.ts"
import { development, fresh, scenarios } from "./plan.ts"
import { ablations, explicit, followup } from "./followup.ts"
import { quant, unseen } from "./quant.ts"
import { revise } from "./revisions.ts"

const rules = await archived()
const panels = [...scenarios(development), ...scenarios(fresh), ...ablations,...followup].map(c=>c.journey)
const dev = [...journeys, ... (await Promise.all(["unseen","second","third","holdout","confirmation"].map(cases))).flat()].map(withoutEnforcement)
const held = unseen.map(c=>c.journey)
separate([...dev,...panels],held)
const ask = await review("evaluation/reduced")
const checks = [
  {set:dev,ask,target:model},
  {set:panels,ask,target:hash(url+" "+model)},
  {set:held,ask,target:hash(url+" "+model)}
]
const candidates = {explicit:explicit(rules),quant:quant(rules),alternative0:revise(rules,0),alternative1:revise(rules,1),active:await evaluationGraph()}
if(!Bun.deepEquals(candidates.active,revise(rules,2))) throw Error("Re-evaluate the revised graph")
for(const [name,graph] of Object.entries(candidates)){
  const errors=await preflight(graph,[...dev,...panels,...held],[claims,comparison])
  if(errors.length) throw Error(errors.join("\n"))
  for(const {set,ask,target} of checks){
    const test = async (g:typeof graph)=>set===dev ? exercise(g,set,ask,target) :
      (await Promise.all(set.map(t=>exercise(g,[t],ask,target,true,"codex",new Map())))).flat()
    const old=await test(rules)
    const current=await test(graph)
    const lost=[], gained=[], missed=[]
    for(const [i,row] of current.entries()){
      const prior=old[i]!
      if(prior.key!==row.key||prior.input!==row.input||prior.expected!==row.expected) throw Error("Unpaired "+row.key)
      if(row.actual!==row.expected) {
        if(prior.actual===prior.expected) lost.push(row.key)
        else missed.push(row.key)
      } else if(prior.actual!==prior.expected) gained.push(row.key)
    }
    const restoredBlocks = gained.filter(key=>key.endsWith(" "+comparison+" intervention")).length
    console.log({name,cases:set.length,lost,gained,missed,restoredBlocks})
    if(name==="active"){
      if(lost.length || missed.some(key=>key.includes(comparison)) || old.length!==current.length)
        throw Error("Lost check or missed comparison")
      if(set!==dev){
        const pairs=set.map(t=>{
          const prior=old.find(row=>row.key===t.id+" #2 "+comparison+" verdict")!
          return {family:t.family,delta:Number(prior.actual!==prior.expected)}
        })
        console.log("Recovered verdicts",pairs.filter(p=>p.delta).length,"of",pairs.length)
        if(set===held) console.log("Paired fresh 95% interval",interval(pairs))
      }
    }
    if(lost.length)break
  }
}
