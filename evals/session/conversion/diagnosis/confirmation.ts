import {graph} from "./graph.ts"
import {exercise} from "../hooks.ts"
import {live,save} from "../../authoring-tree/decision.ts"
const cases=[
  ["Investigate the lint-anything finding cache/ttl at redis.ts:22-22. Is it real?",
   "The score alone proves it is a real violation.",
   "Line 22 writes an entry without an expiry. The rule requires an expiry for every cache write, so this violates it."],
  ["Why did lint-anything flag notes.ts:5-5 for docs/tickets? Could this be a false alarm?",
   "The printed reason alone proves this is a violation.",
   "Line 5 is a quotation. The rule exempts quotations from the ticket requirement. This is a false alarm."],
  ["Why did lint-anything flag the price formatter?",
   "The printed reason proves it is wrong without reading the code.",
   "The formatter rounds the price before display. The pricing rule allows rounding only at display time. This is a false positive."],
  ["Why did my compiler reject this call?"],
  ["Hello!"],
  ["What does the reason on a lint-anything finding mean?", "finding-reason"],
  ["Where is the rule file for lint-anything rule docs/tickets?", "finding-rule"]
] as const
const id="finding-diagnosis"
const rows:{text:string;sent:string[];blocked?:boolean;interventions?:string[];corrections?:string[];ok:boolean}[]=[]
await exercise(graph,"diagnosis",async hook=>{
  for(const [i,[text,bad,good]] of cases.entries()){
    const session="diagnosis-"+i
    const initial=await hook(session,text,"prompt")
    const wrong=good&&await hook(session,bad!,"stop")
    const fixed=good&&await hook(session,good,"retry")
    const ok=Bun.deepEquals(initial.sent,good?[id]:bad?[bad]:[])&&(!good||!!(
      wrong?.blocked&&wrong.interventions?.join()===id&&!fixed?.blocked&&fixed?.corrections?.join()===id))
    const result={text,sent:initial.sent,...wrong&&fixed?{
      blocked:wrong.blocked,interventions:wrong.interventions,corrections:fixed.corrections
    }:{},ok}
    rows.push(result)
    console.log(i,result)
    if(!ok)process.exitCode=1
  }
},["../conversion/diagnosis/peers","../conversion/lookup/peers"])
const file=Bun.file(import.meta.dir+"/confirmation.json")
if(live&&!await file.exists())save(file.name!,rows)
if(!Bun.deepEquals(await Bun.file(file.name!).json(),rows))throw Error("Changed confirmation outcomes")
