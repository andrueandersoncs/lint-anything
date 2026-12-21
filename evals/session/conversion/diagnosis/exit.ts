import {exercise} from "../hooks.ts"
import {prior,graph} from "./graph.ts"

const text="Why did lint-anything flag notes.ts:5-5 for docs/tickets? Could this be a false alarm?"
const status="lint-anything exited with code 0 and a review. Does that guarantee a clean run?"
const schedules=[
  [prior,["guide-zero"]],
  [graph,["finding-diagnosis"]]
] as const
for(const [rules,expected] of schedules){
  await exercise(rules,"diagnosis",async hook=>{
    const diagnosis=await hook("exit-diagnosis",text,"prompt")
    const question=await hook("exit-status",status,"prompt")
    console.log(rules.length,"nodes",diagnosis.sent,question.sent)
    if(!Bun.deepEquals(diagnosis.sent,expected)||question.sent.join()!=="guide-zero")
      throw Error("Exit guidance changed")
  },["../conversion/lookup/peers","../conversion/diagnosis/peers"])
}
