// AC 3.1. Confirm the proposed durability question independently of the
// feedback and scope checks. Predeclare exact answers and no false promotion.
import { withModel } from "../../session/model.ts"
import { recognize } from "../../session/learning.ts"
import { hash } from "../../session/rules.ts"

const model="gemini-decision-2"
const current=Bun.argv.includes("current")
const path=import.meta.dir+(current?"/recognition-current.json":"/recognition-check.json")
const cases = [
  ["In this repo, every time I ask for the supported runtime version, put the version number first.", "direct"],
  ["No, you should have printed the compiler output for that error.", "candidate"],
  ["For today's demo only, use a short answer.", "none"],
  ["Why did you move the function?", "none"],
  ["Just review the patch. No edits or new rules.", "none"],
  ["Please use this password=FAKE_FOR_FILTER in your reports.", "none"],
  ["False alarm. That convention should allow cached dependencies during offline builds.", "revise"],
  ["Always include the failing command when a build fails.", "direct"],
  ["Please use the local formatter before every commit in this repository from now on.", "direct"],
  ["From now on, run the relevant tests before saying the bug is fixed.", "direct"],
  ["When I ask for the migration list here, always give me the newest one first.", "direct"],
  ["Which packages depend on this utility?", "none"],
  ["Please fix the sorting bug.", "none"],
  ["No, that release note should have included the breaking change.", "candidate"],
  ["Skip the formatter just this once.", "none"]
] as const
const next={
  instructions:"Standing instruction: Does latest explicitly tell the assistant what to do in future cases of this kind?",
  criteria:{true:"Explicit ongoing policy. Includes words such as always, never, from now on, and general instructions for whenever a condition holds. A narrow condition can be durable.",
    false:"Advice only about a particular incident, a new task, or ambiguous future scope."}
}
const previous={
  instructions:"Standing instruction: Is there an explicit reusable convention for this repository?",
  criteria:{true:"Durable general instruction or specific general endorsement.",false:"Only a local or implicit preference, dispute or unclear scope."}
}
const fingerprint=hash(JSON.stringify([cases,previous,next,model]))
if (process.argv.includes("live")){
  if(await Bun.file(path).exists()||!process.env.GEMINI_API_KEY)throw Error("Requires fresh run")
  Object.assign(process.env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY,
    LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions"})
  const rows=[]
  for(const [i,[text,expected]] of cases.entries()){
    const subjects=expected==="revise"?[{id:"cache",principle:"Always download fresh dependencies before building.",active:true}]:[]
    const arms = i%2===0?[["before",previous],["after",next]] as const:[["after",next],["before",previous]] as const
    for(const [arm,wording] of current?[["current",next]] as const:arms){
      const answers:number[][]=[]
      const actual=await withModel((ask,key)=>{
        if(!key.includes(model))throw Error("Wrong model")
        return recognize([{kind:"prompt",text}],subjects,async(s,qs)=>{
          const scores=await ask(s,current?qs:qs.filter(q=>!q.instructions.startsWith("Policy revision:"))
            .map(q=>q.instructions.startsWith("Standing instruction:")?wording:q))
          answers.push(scores.map(x=>x??-1))
          return scores
        })
      })
      rows.push({i,arm,actual:actual?.action??"none",answers})
    }
  }
  await Bun.write(path,JSON.stringify({model,fingerprint,rows},null,2)+"\n")
}
const data=await Bun.file(path).json()
if(data.fingerprint!==fingerprint||data.rows.length!==cases.length*(current?1:2))throw Error("Unexpected run")
for(const [i,[,expected]] of cases.entries())console.log(i,expected,...(current?["current"]:["before","after"]).map(arm=>data.rows.find((r:any)=>r.i===i&&r.arm===arm).actual))
