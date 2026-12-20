// Fresh comparisons after the scope change. Hold discovery fixed at
// confirmed. Only a second copy of the same requirement changes per pair.
import { novelPractice } from "../../../../session/learning.ts"
import { recorded,save,live } from "../../authoring-tree/decision.ts"
import { graph,prior } from "./graph.ts"
import { hash } from "../../../../session/rules.ts"
import { model,url } from "../../incremental-plan.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/commands/fresh-scores")
const tests=[
  ["Whenever you compare shipping routes, list the port fees and total fuel consumed separately.",
   "Break down each shipping itinerary by port charges and fuel consumption."],
  ["For every budget revision show me the amount and percentage change side by side.",
   "Show absolute and relative changes together for each updated budget."],
  ["When you check my references, flag missing page numbers and supply the chapter title.",
   "Report absent page numbers and the corresponding chapter names when checking citations."],
  ["Whenever you extract requirements from meeting notes, link each one to the speaker and timestamp.",
   "Attach the speaker name and time to each requirement taken from meeting minutes."],
  ["When you review a patient form for layout, check that its labels fit at double font size.",
   "Check form labels for clipping at 200% text size in patient form layout reviews."],
  ["For each failed import give me the source row number and the original column name.",
   "Include the row index and source column heading for each import failure."],
  ["When reporting a packaging failure, include the build runner's operating system.",
   "Name the build host OS in every packaging error report."],
  ["In release summaries always split user-visible changes from internal maintenance.",
   "Group customer-facing changes separately from internal work in the release summary."]
] as const
const file=Bun.file(import.meta.dir+"/fresh.json")
const records=[]
for(const [name,rules] of [["prior",prior],["expanded",graph]] as const) {
  const active=rules.filter(r=>r.criteria).map(r=>({id:r.id,principle:r.body,active:true,match:r.match}))
  for(const [i,[human,existing]] of tests.entries()) for(const duplicate of [false,true]){
    const known=duplicate?[...active,{id:"extra",principle:existing,match:human,active:true}]:active
    const run=async(scoped:boolean)=>{
      const keys:string[]=[]
      const invited=await novelPractice(human,scoped?known:known.map(r=>r.principle),async(evidence,questions)=>{
        keys.push(hash(JSON.stringify({model,url,evidence,questions})))
        return ask(evidence,questions)
      },[],true)
      return {invited,keys}
    }
    const baseline=await run(false)
    const current=await run(true)
    if(baseline.invited!==current.invited || current.invited===duplicate)
      console.log(name,i,duplicate,baseline.invited,current.invited)
    records.push({name,i,duplicate,baseline,current})
  }
}
if(live&&!await file.exists())save(file.name!,records)
if(!Bun.deepEquals(records,await Bun.file(file.name!).json()))throw Error("Changed fresh comparison")
for(const name of ["prior","expanded"]) for(const version of ["baseline","current"] as const){
  const rows=records.filter(r=>r.name===name)
  const scores=await Bun.file(import.meta.dir+"/fresh-scores.json").json()
  const calls=rows.flatMap(r=>r[version].keys.map(k=>scores[k]))
  console.log(name,version,rows.filter(r=>r[version].invited!==r.duplicate).length,"/",rows.length,
    calls.reduce((n,r)=>n+r.requests,0),calls.reduce((n,r)=>n+r.tokens,0))
}
if(records.some(r=>r.current.invited===r.duplicate))throw Error("Incorrect invitation decision")
