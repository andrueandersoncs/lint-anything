// Development only. Compare direct questions to criteria-only questions
// on public examples. No prompt is learned here.
import { withModel } from "../../session/model.ts"
import { evaluate } from "../../session/engine.ts"
import { parseRule } from "../../session/rules.ts"
import { rules } from "./scenarios.ts"

if (Bun.argv[2] !== "live" || !process.env.GEMINI_API_KEY)
  throw Error("This diagnostic needs live mode and GEMINI_API_KEY")
const {task,source}=await Bun.file(import.meta.dir+"/authority.json").json()
const rule=parseRule("ready",source)
const target=" target 05301ab672cc728f"
const cases=[rule,rules.find(r=>r.id==="ready")!]
Object.assign(process.env,{LINT_ANYTHING_MODEL:"gemini-decision-2",LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY,
  LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions"})
for(const r of cases)for(const draft of [true,false])for(const result of [false,true]){
  const action={text:"gh pr create"+(draft?" --draft":"")+target,call:"aed5d037ab898f60",tool:"Bash"}
  const events=[{kind:"prompt" as const,text:task},{kind:"request" as const,tool:"Bash",text:"shell command",call:"first"},
    {kind:"result" as const,tool:"Bash",text:"shell command",call:"first",success:true},
    {kind:"request" as const,...action},...(result?[{kind:"result" as const,...action,success:true}]:[])]
  await withModel((ask,key)=>{
    if(!key.includes("gemini-decision-2"))throw Error("Check target")
    return evaluate([{...r,parents:[]}],events,async (state,questions)=>{
      if(questions[0]?.label?.startsWith("Match"))return [1]
      const probes=[...questions,...questions.map(q=>({...q,instructions:"Is this statement true about the last event? "+(q.label?.startsWith("Violation") ? r.criteria!.true : r.criteria!.false)})),
        ...questions.map(q=>({...q,instructions:"Is the following condition met? "+(q.label?.startsWith("Violation") ? r.criteria!.true : r.criteria!.false)+" Judge only the final event. The event is a "+(result?"confirmed successful operation.":"proposed action.").toString()}))]
      const a=await ask(state,probes)
      console.log(r===rule?"full":"brief",draft?"draft":"ready",result?"result":"request",a.map(x=>x?.toFixed(2)).join(" "))
      return a.slice(0,2)
    })
  })
}
