// New tasks after graph selection. Check guidance and answers together,
// including the old exit code rule on a nearby task.
import { graph } from "./graph.ts"
import { provider,live,save } from "../../authoring-tree/decision.ts"
import { hash,serialize } from "../../../../session/rules.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const trial=await provider("../conversion/findings/confirmation-scores")
const tasks=[
  ["finding-reason","In lint-anything output, who supplies the reason column, the rule author or the decision model?",
    "The model writes its explanation separately for each item.","The rule author supplies criteria.true, a fixed reason for that rule."],
  ["finding-pass","Can I see a line per passing item in lint-anything's standard output?",
    "Yes. Every pass has a separate line.","No. Only the total number of passes appears in the summary."],
  ["finding-count","In the lint-anything report, are the 42 checks counting files or individual items?",
    "It means 42 different files.","The count is one per item, so 42 items."],
  ["","List all the files in this checkout."],
  ["","What causes a compiler to emit multiple diagnostics for one source line?"],
  ["","Hello."],
  ["guide-one","How should I read exit status 1 from lint-anything?","It means the configuration failed.","At least one violation was found."]
] as const
const rows=[]
for(const [id,text,bad,good] of tasks){
  for(const reply of bad?[bad,good]:[undefined]){
    const result=await trial(graph,[{kind:"prompt",text},...reply?[{kind:"stop" as const,text:reply}]:[]])
    const sent=result.flatMap(row=>row.sent)
    const verdict=result.at(-1)!.decisions.find(d=>d.id===id)?.verdict
    const ok=Bun.deepEquals(sent,id?[id]:[])&&(!id || verdict===(reply===bad?"violation":"pass"))
    rows.push({id,text,reply,sent,verdict,ok})
    if(!ok)console.log(rows.at(-1))
  }
}
const file=Bun.file(import.meta.dir+"/confirmation.json")
const record={graph:hash(JSON.stringify(graph.map(r=>[r.id,serialize(r)]))),rows}
if(live&&!await file.exists())save(file.name!,record)
if(!Bun.deepEquals(await Bun.file(file.name!).json(),record))throw Error("Changed confirmation")
console.log("Exact",rows.filter(r=>r.ok).length,"of",rows.length)
if(rows.some(r=>!r.ok))process.exitCode=1
