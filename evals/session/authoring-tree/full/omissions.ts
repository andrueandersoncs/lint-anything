// Recover the failed stage using the exact recorded caller and questions.
import { assess } from "../../../../session/assessment.ts"
import { hash } from "../../../../session/rules.ts"
import { model } from "../../incremental-plan.ts"
import { recorded, live } from "../decision.ts"
import { tasks } from "./holdout.ts"
import { corpus } from "./install.ts"

if (live) throw Error("Offline analysis only")
const rules = await corpus()
const expected:Record<string,{required:string[]}> = await Bun.file(import.meta.dir+"/expected.json").json()
const ask = await recorded("full/routing")
for (const {id, prompt} of tasks) {
  const event = {kind:"prompt" as const, text:prompt}
  const session = hash(JSON.stringify([event]))
  const state = {events:[event],seen:[],active:[]}
  const scores = new Map<string,number | undefined>()
  const result = await assess({host:"claude",session,event},
    {session,state,id:hash(session+0),prior:[],revision:1},rules,async (evidence,questions)=>{
      const values = await ask(evidence,questions)
      questions.forEach((q,i)=>{
        const key = /^(Match|Compatible) \[([^\]]+)\]/.exec(q.instructions)
        if (key) scores.set(key[1]+" "+key[2],values[i])
      })
      return values
    },model,{model,matches:new Map()})
  for (const key of expected[id]!.required) {
    if (result.observations.some(o=>o.rule===key && o.disclosed)) continue
    const match = scores.get("Match "+key)
    const compatible = scores.get("Compatible "+key)
    const stage = match === undefined ? "No match score" : match<.8 ? "Match "+match.toFixed(4) :
      compatible!==undefined && compatible<.8 ? "Compatibility "+compatible.toFixed(4) :
      result.decisions.some(d=>d.id===key && d.applicable) ? "Budget" : "Unknown"
    console.log(id,key,stage)
  }
}
