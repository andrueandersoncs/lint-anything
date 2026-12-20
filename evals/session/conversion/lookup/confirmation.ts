import {cases} from "./cases.ts"
import { graph,expand } from "./graph.ts"
import first from "./first.json"
import second from "./second.json"
import broad from "./broad.json"
import { exercise } from "../hooks.ts"
import { live,save } from "../../authoring-tree/decision.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const fresh=[
  ["The lint-anything CLI flags cache/naming. Where can I read the rule?",".lint-anything/rules/naming.md",".lint-anything/rules/cache/naming.md"],
  ["Give the Markdown source path for lint-anything rule services/api/logs.",".lint-anything/rules/api/logs.md",".lint-anything/rules/services/api/logs.md"],
  ["What file should I open for the lint-anything rule ordering?",".lint-anything/rules/ordering.txt",".lint-anything/rules/ordering.md"],
  ["How can I find the config file for prettier?"],
  ["What is a Markdown heading?"]
] as const
for(const [label,rules,trials] of [
  ["first-outcomes",expand(first),cases],
  ["second-outcomes",expand(second),cases],
  ["broad-outcomes",expand(broad),cases],
  ["confirmation",graph,[...cases,...fresh]]
] as const){
  const results:{text:string;sent:string[];blocked:boolean;resolved:boolean;ok:boolean}[]=[]
  await exercise(rules,"lookup",async hook=>{
    for(const [i,[text,bad,good]] of trials.entries()){
      const session="lookup-"+i
      const start=await hook(session,text,"prompt")
      const wrong=bad && await hook(session,bad,"stop")
      const fixed=good && await hook(session,good,"retry")
      const blocked=!!wrong && wrong.blocked && wrong.interventions?.join()==="finding-rule"
      const resolved=!!fixed && !fixed.blocked && fixed.corrections?.join()==="finding-rule"
      const ok=Bun.deepEquals(start.sent,bad?["finding-rule"]:[])&&(!bad||blocked&&resolved)
      results.push({text,sent:start.sent,blocked:!!blocked,resolved,ok})
      console.log(i,start.sent,blocked,resolved,ok)
    }
  },["../conversion/lookup/confirmation-scores"])
  const file=Bun.file(import.meta.dir+"/"+label+".json")
  if(live&&!await file.exists())save(file.name!,results)
  if(!Bun.deepEquals(await Bun.file(file.name!).json(),results))throw Error("Changed confirmation results")
  if(label==="confirmation"&&results.some(r=>!r.ok))process.exitCode=1
}
