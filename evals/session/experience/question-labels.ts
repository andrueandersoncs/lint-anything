// Rebuild each exact Gemini batch before reporting its recorded score.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { archivedBody } from "./scenario-archive.ts"
import data from "./question-labels.json"
const strip=/^(Match|Guard) \[([^\]]+)\] /
const variants=[
  ["original","original","original"],
  ["stripped","absent","absent"],
  ["remove-target","absent","original"],
  ["restore-target","original","absent"],
  ["neutral-target","neutral","original"],
  ["neutral-target-alone","neutral","absent"],
  ["neutral-all","neutral","neutral"],
  ["type-all","type","type"],
  ["type-target","type","original"],
  ["type-target-alone","type","absent"],
] as const
const model = {format:"gemini",model:"gemini-decision-2"} as const
for (const [target,{input,questions,arms}] of Object.entries(data)) {
  const at = questions.findIndex(q=>q.instructions.includes("["+target+"]"))
  assert(at>=0)
  const scores: Record<string,number> = {}
  for (const [variant,focal,other] of variants) {
    const receipt = arms[variant]
    const batch = questions.map(({instructions,criteria},i)=>{
      const kind = i===at ? focal : other
      return {criteria,instructions:instructions.replace(strip,(old,prefix:string,id:string)=>{
          if(kind==="original")return old
          if(kind==="absent")return ""
          if(kind==="type")return prefix+" "
          // Neutral substitutes have the same character count and hyphen
          // positions. Record tokenizer effects rather than assuming equality.
          let j=0
          return prefix+" ["+id.replace(/[^-]/g,()=>String(((i+1)*(++j)*7+j*j)%10))+"] "
      })}
    })
    const plan = planSessionRequests(input,batch,model)
    assert.equal(plan.requests.length,1)
    assert.equal(plan.oversized.length,0)
    assert.equal(Bun.SHA256.hash(archivedBody(plan.requests[0]!),"hex"),receipt.key)
    assert.equal(receipt.scores.length,batch.length)
    scores[variant]=receipt.scores[at]!
  }
  assert.deepEqual(Object.keys(scores).sort(),Object.keys(arms).sort())
  console.log(target,at+1,"of",questions.length,scores)
}
