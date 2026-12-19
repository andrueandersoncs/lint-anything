import { Effect, Result } from "effect"
import { DecisionModel, endpointTarget } from "../../../../src/decision-model.ts"
import { classify, detect } from "../../../../learning/detect.ts"
import { model, url } from "../../incremental-plan.ts"
import { recorded } from "../decision.ts"
import prompts from "./local.json"

const ask=await recorded("progressive/local-scores")
for(const [i,prompt] of prompts.entries()){
  let initial:number[]=[]
  const result = await Effect.runPromise(detect({prompt,recent:"",policies:{},candidates:{}}).pipe(
    Effect.provideService(DecisionModel,DecisionModel.of({
      target:endpointTarget({model,url}),
      stats:Effect.succeed(new Map()),
      ask:(_,state,questions)=>Effect.promise(async()=>{
        const scores=(await ask(state,questions)).map(x=>{
          if(x===undefined)throw Error("Missing judgment")
          return x
        })
        if(!initial.length)initial=scores
        return scores.map(s=>Result.succeed(s))
      })
    }))))
  const raw=await classify(initial,[],false)
  console.log(i+1,raw.action,result?.action,result?.probabilities.fileConvention?.toFixed(3))
}
