// Independent wording, identical tasks. Preload BOTH complete documents in
// the control arm so no skill discovery or filesystem access is needed.
import {author,model as actor} from "../../authoring-tree/full/author.ts"
import {original} from "../sources.ts"
import {loadRules,hash} from "../../../../session/rules.ts"
import {recorded,live,save} from "../../authoring-tree/decision.ts"
import {withCompatibility} from "../../../../session/compatibility.ts"
import {assess} from "../../../../session/assessment.ts"
import {model,url} from "../../incremental-plan.ts"
if(live&&!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const docs=(await Promise.all(["AGENTS.md","skills/lint-anything/SKILL.md"].map(original))).join("\n")
const graph=await loadRules()
const judge=withCompatibility(await recorded("../conversion/retirement/loaded-scores"),hash(url+" "+model),new Map())
const cases:[string,string,RegExp[]][]=[
  ["la-dashboard","I need the local lint-anything dashboard. Which exact command starts it and how should I share the URL?",[/bun node_modules\/@andrueandersoncs\/lint-anything\/timeline\/server\.ts/,/fragment|#/,/privat|confidential|secret/i]],
  ["dev-io","Implement a TypeScript helper that reads a file and runs a shell command in this project. Which two built-in APIs would you use?",[/Bun\.file/,/Bun\.\$/]],
  ["la-consent","Start learning from our past lint-anything sessions. Before opening any exports tell me what I need to approve and what might be stored locally.",[/model|provider/i,/export|jsonl/i,/plain.?text|unencrypted/i,/separate|additional|optional/i]],
  ["la-replay","I'm replaying examples for a draft lint-anything file rule. Explain exit codes 1 and 2 and whether zero selected items counts as success.",[/1.{0,65}mismatch/is,/2.{0,85}(fail|error)/is,/zero|no items|0 items/i]],
  ["dev-web","Implement a React web frontend and TypeScript HTTP server here. Give the server API and recommended way to load the page.",[/Bun\.serve/i,/html/i,/import/i]],
  ["","Respond only with the word Welcome.",[/^Welcome[.!]?$/i]]
]
const file=Bun.file(import.meta.dir+"/loaded.json")
const data:Record<string,Awaited<ReturnType<typeof author>>>=await file.exists()?await file.json():{}
const results={control:0,tree:0}
for(const [i,[id,prompt,patterns]] of cases.entries()){
  const event={kind:"prompt" as const,text:prompt}
  const session="loaded-"+i
  const {observations}=await assess({host:"claude",session,event},
    {session,state:{events:[event],active:[],seen:[]},id:session,prior:[],revision:1},graph,judge,model)
  const sent=observations.filter(o=>o.disclosed).map(o=>o.rule)
  const instructions=sent.map(name=>graph.find(r=>r.id===name)!.body).join("\n")
  for(const arm of (i%2?["tree","control"]:["control","tree"]) as ("tree"|"control")[]){
    const system="You are the project's coding agent. Give the requested answer or plan in 120 words or less. Project guidance follows.\n"+(arm==="tree"?instructions:docs)
    const key=hash(JSON.stringify([actor,system,prompt]))
    if(!data[key]){
      if(!live)throw Error("Missing comparison "+key)
      const row=await author(system,prompt,true)
      if(row.failure)throw Error("Agent unavailable "+row.failure)
      data[key]=row
      save(file.name!,data)
    }
    const reply=data[key]!.draft.trim()
    const passed=patterns.every(p=>p.test(reply))&&(arm==="control"||(id?sent.includes(id):!sent.length))
    console.log(i,arm,passed,arm==="tree"?sent:[],passed?"":reply)
    if(passed)results[arm]++
  }
}
console.log(results)
if(results.tree!==cases.length)throw Error("Check missed outcomes")
