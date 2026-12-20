// Evaluate the effects of a graph expansion on future learning. Replay
// confirmed instructions, each alone and with a previous paraphrase.
import { novelPractice } from "../../../../session/learning.ts"
import { pairs } from "../../guides/migration/pairs.ts"
import { recorded,save,live } from "../../authoring-tree/decision.ts"
import { graph,prior } from "./graph.ts"
import { hash } from "../../../../session/rules.ts"
import { model,url } from "../../incremental-plan.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/findings/learning-scores")
const old=await Bun.file(import.meta.dir+"/../commands/learning-scores.json").json()
const covered=[
  "Always explain that the lint-anything reason is the rule's fixed criteria.true, never a model rationale.",
  "Count one lint-anything check per item when interpreting the summary.",
  "Explain that passing lint-anything items are only counted in the summary."
]
const rows=[]
for(const [name,rules] of [["prior",prior],["expanded",graph]] as const){
  const active=rules.filter(r=>r.criteria)
  const calls:string[]=[]
  const run=async(human:string,duplicate?:string)=>{
    const known=active.map(r=>({id:r.id,principle:r.body,match:r.match,active:true}))
    if(duplicate)known.splice(active.filter(r=>r.id<"existing").length,0,{id:"existing",principle:duplicate,match:"",active:true})
    return novelPractice(human,known,async(evidence,questions)=>{
      const key=hash(JSON.stringify({model,url,evidence,questions}))
      calls.push(key)
      return old[key]?.scores ?? ask(evidence,questions)
    },[],true)
  }
  const missed=[],unwanted=[],offered=[]
  for(const [i,[human,duplicate]] of pairs.entries()){
    if(!await run(human))missed.push(i)
    if(await run(human,duplicate))unwanted.push(i)
  }
  for(const [i,human] of covered.entries())if(await run(human))offered.push(i)
  const data={...await Bun.file(import.meta.dir+"/learning-scores.json").json(),...old}
  const row={name,missed,unwanted,offered,
    requests:calls.reduce((n,k)=>n+data[k].requests,0),tokens:calls.reduce((n,k)=>n+data[k].tokens,0)}
  rows.push(row)
  console.log(row)
  if(missed.length || unwanted.length || name==="expanded" && offered.length)process.exitCode=1
}
const file=Bun.file(import.meta.dir+"/continuity.json")
if(live&&!await file.exists())save(file.name!,rows)
if(!Bun.deepEquals(await Bun.file(file.name!).json(),rows))throw Error("Changed learning outcomes or usage")
