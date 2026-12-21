import {original} from "./sources.ts"
// Compare identical reader tasks in disposable static and hook-only projects.
// Both arms may consult installed instructions. Only the static arm gets
// AGENTS.md, the skill and its running reference.
import { run } from "./client.ts"
import { live,save } from "../authoring-tree/decision.ts"
import { hash,serialize } from "../../../session/rules.ts"
import type { Rule } from "../../../session/types.ts"
import { guide,skill } from "./cases.ts"
import { reference } from "./findings/practices.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY

type Task=readonly [id:string,prompt:string,expected:string]
export async function compareAnswers(folder:string,graph:Rule[],tasks:readonly Task[],format:string,exact=false){
  const staticText=await Promise.all([guide,skill,reference].map(f=>original(f)))
  const file=Bun.file(import.meta.dir+"/"+folder+"/native.json")
  const data:Record<string,Awaited<ReturnType<typeof run>>>=await file.exists()?await file.json():{}
  const scores={static:0,rules:0}
  for(const [i,[id,text,expected]] of tasks.entries()){
    const prompt=text+" Give only the answer "+format+". You may read available instructions with shell commands. No edits."
    for(const tree of i%2?[true,false]:[false,true]){
      const fixtures:Record<string,string>={"package.json":'{"private":true}'}
      if(!tree)fixtures[".agents/skills/lint-anything/references/running.md"]=staticText[2]!
      const key=hash(JSON.stringify([tree?graph.map(r=>[r.id,serialize(r)]):staticText,fixtures,prompt]))
      if(!data[key]){
        if(!live)throw Error("Missing native result "+id)
        data[key]=await run(tree,prompt,graph,folder+"/",fixtures)
        save(file.name!,data)
      }
      const row=data[key]!
      const ok=(exact&&id?row.reply:row.reply.toLowerCase().replace(/[.!]$/,""))===expected&&!row.blocked&&
        Bun.deepEquals(row.sent,tree&&id?["finding-"+id]:[])&&row.model==="gpt-6.3-astra"
      console.log(id||"control",tree?"rules":"static",ok,row.sent,row.incomplete)
      if(ok)scores[tree?"rules":"static"]++
      if(row.incomplete.length||row.model!=="gpt-6.3-astra"||row.blocked||(!tree&&row.sent.length))throw Error("Invalid native evidence")
      if(tree&&!ok)throw Error("Incorrect answer or disclosure "+id)
    }
  }
  console.log("Correct answers and delivery",scores)
}
