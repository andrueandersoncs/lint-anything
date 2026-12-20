// Hold discovery fixed. Compare the same confirmed practices with and
// without an existing paraphrase against the prior and current rules.
import { novelPractice } from "../../../../session/learning.ts"
import { pairs } from "../../guides/migration/pairs.ts"
import { recorded,save,live } from "../../authoring-tree/decision.ts"
import { graph,prior } from "./graph.ts"
import { hash } from "../../../../session/rules.ts"
import { model,url } from "../../incremental-plan.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/commands/learning-scores")
const coverage=[
  "For direct execution of JavaScript files here use bun, never node.",
  "Use bun build for bundling files instead of webpack.",
  "Install the repository's dependencies with bun install instead of npm install.",
  "Use bun run for package.json scripts instead of npm run.",
  "Use bunx instead of npx to invoke a package executable.",
  "Do not count an inconclusive finding as a pass even when lint-anything exits 0.",
  "A lint-anything exit status of 1 indicates a violation.",
  "Interpret a lint-anything exit code of 2 as a failed check."
]
for(const scoped of [false,true]) {
  const rows=[]
  for(const [name,rules] of [["prior",prior],["expanded",graph]] as const){
    const active=rules.filter(r=>r.criteria)
    const run=async(human:string,duplicate?:string)=>{
      const known=active.map(r=>scoped?{id:r.id,principle:r.body,match:r.match,active:true}:r.body)
      if(duplicate) known.splice(active.filter(r=>r.id<"existing").length,0,duplicate)
      const calls:string[]=[]
      const invited=await novelPractice(human,known,async(evidence,questions)=>{
        calls.push(hash(JSON.stringify({model,url,evidence,questions})))
        return ask(evidence,questions)
      },[],true)
      return {invited,calls}
    }
    const different=[],same=[],overlap=[]
    for(const [human,duplicate] of pairs){
      different.push(await run(human))
      same.push(await run(human,duplicate))
    }
    for(const human of coverage) overlap.push(await run(human))
    const data=await Bun.file(import.meta.dir+"/learning-scores.json").json()
    const batches=[...different,...same,...overlap].flatMap(r=>r.calls.map(key=>data[key]))
    const row={name,novel:different.map(r=>r.invited),duplicate:same.map(r=>r.invited),covered:overlap.map(r=>r.invited),
      requests:batches.reduce((n,b)=>n+b.requests,0),tokens:batches.reduce((n,b)=>n+b.tokens,0)}
    if (scoped && (row.novel.includes(false) || row.duplicate.includes(true) ||
      name==="expanded" && row.covered.includes(true))) throw Error("Learning regression")
    console.log(scoped?"With conditions":"Body only",row)
    rows.push(row)
  }
  const snapshot=Bun.file(import.meta.dir+(scoped?"/learning.json":"/initial-learning.json"))
  if(live&&!await snapshot.exists())save(snapshot.name!,rows)
  if(!Bun.deepEquals(rows,await Bun.file(snapshot.name!).json()))throw Error("Changed learning or cost")
}

// Reuse the ambiguous recorded comparison. Neither a draft nor two rules
// with the same body identify a unique condition for the follow-up.
const active=graph.filter(r=>r.criteria).map(r=>({id:r.id,principle:r.body,match:r.match,active:true}))
const instruction=active.find(r=>r.id==="history-scope")!
const draft={...instruction,active:false,closed:true}
for(const subjects of [
  active.map(r=>r===instruction?draft:r),
  [...active,{...instruction,id:"also",match:"Another situation."}]
]){
  const invited=await novelPractice(pairs[3][0],subjects,async(evidence,questions)=>{
    if(evidence.includes('"appliesWhen"'))throw Error("Used ambiguous scope")
    return ask(evidence,questions)
  },[],true)
  if(invited)throw Error("Ambiguous overlap must withhold an invitation")
}
