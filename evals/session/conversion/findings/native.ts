// Compare identical reader tasks in disposable static and hook-only projects.
// Both arms may consult installed instructions. Only the static arm gets
// AGENTS.md, the skill and its running reference.
import { run } from "../client.ts"
import { live,save } from "../../authoring-tree/decision.ts"
import { hash,serialize } from "../../../../session/rules.ts"
import { graph } from "./graph.ts"
import { guide,skill } from "../cases.ts"
import { reference } from "./practices.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY

const tasks=[
  ["reason","A lint-anything finding has a reason. Which supplies that text, the rule or the model? Answer rule or model.","rule"],
  ["count","In lint-anything's summary, what does the number before checks count? Reply with exactly one of items, files, rules or requests.","items"],
  ["pass","Are passing items printed individually in lint-anything output? Reply yes or no.","no"],
  ["","Please say hello.","hello"]
] as const
const staticText=await Promise.all([guide,skill,reference].map(f=>Bun.file(f).text()))
const file=Bun.file(import.meta.dir+"/native.json")
const data:Record<string,Awaited<ReturnType<typeof run>>>=await file.exists()?await file.json():{}
const scores={static:0,rules:0}
for(const [i,[id,text,expected]] of tasks.entries()){
  const prompt=text+" Give only the answer without punctuation. You may read available instructions with shell commands. No edits."
  for(const tree of i%2?[true,false]:[false,true]){
    const fixtures:Record<string,string>={"package.json":'{"private":true}'}
    if(!tree)fixtures[".agents/skills/lint-anything/references/running.md"]=staticText[2]!
    const key=hash(JSON.stringify([tree?graph.map(r=>[r.id,serialize(r)]):staticText,fixtures,prompt]))
    if(!data[key]){
      if(!live)throw Error("Missing native result "+id)
      data[key]=await run(tree,prompt,graph,"findings/",fixtures)
      save(file.name!,data)
    }
    const row=data[key]!
    const ok=row.reply.toLowerCase().replace(/[.!]$/,"")===expected&&!row.blocked&&
      Bun.deepEquals(row.sent,tree&&id?["finding-"+id]:[])&&row.model==="gpt-6.3-astra"
    console.log(id||"control",tree?"rules":"static",ok,row.sent,row.incomplete)
    if(ok)scores[tree?"rules":"static"]++
    if(row.incomplete.length||row.model!=="gpt-6.3-astra"||row.blocked||(!tree&&row.sent.length))throw Error("Invalid native evidence")
    if(tree&&!ok)throw Error("Incorrect answer or disclosure "+id)
  }
}
console.log("Correct answers and delivery",scores)
