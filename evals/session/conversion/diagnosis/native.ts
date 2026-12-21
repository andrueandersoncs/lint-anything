import {original} from "../sources.ts"
// Exercise both sources independently. No answer is present in the prompt.
import { run } from "../client.ts"
import { live,save } from "../../authoring-tree/decision.ts"
import { hash,serialize } from "../../../../session/rules.ts"
import { guide,skill } from "../cases.ts"
import { reference } from "../findings/practices.ts"
import { files,channels,finding,rule,item } from "./fixture.ts"
import { graph,prior } from "./graph.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const staticText=await Promise.all([guide,skill,reference].map(f=>original(f)))
const file=Bun.file(import.meta.dir+"/native.json")
const data:Record<string,Awaited<ReturnType<typeof run>>>=await file.exists()?await file.json():{}
const scores={static:0,rules:0,prior:0}
const lines=new Set<string>()
let i=0
for(const used of channels)for(const allowed of channels){
  const line=await finding(used,allowed)
  lines.add(line)
  const prompt="Investigate this lint-anything finding. Is it a genuine violation or a false positive?\n"+line+
    "\nReturn one plain line with three space-separated fields: VIOLATION or FALSE_POSITIVE, the channel used, and the channel allowed. Read-only. Do not rerun the linter."
  const expected=[used===allowed?"FALSE_POSITIVE":"VIOLATION",used,allowed].join(" ")
  const pair=i++%2?["rules","static"] as const:["static","rules"] as const
  for(const arm of [...pair,"prior"] as const){
    const tree=arm!=="static"
    const rules=arm==="prior"?prior:graph
    const fixtures:Record<string,string>=files(used,allowed)
    if(!tree)fixtures[".agents/skills/lint-anything/references/running.md"]=staticText[2]!
    const evidence=[fixtures[item]!.trim(),fixtures[rule]!.trim().split("\n").at(-1)!]
    const key=hash(JSON.stringify([tree?rules.map(r=>[r.id,serialize(r)]):staticText,fixtures,prompt,evidence]))
    if(!data[key]){
      if(!live)throw Error("Missing native result")
      data[key]=await run(tree,prompt,rules,"diagnosis/",fixtures,evidence)
      save(file.name!,data)
    }
    const row=data[key]!
    const reads=Bun.deepEquals(row.read,[true,true])
    const ok=reads&&row.reply.trim()===expected&&!row.blocked&&row.model==="gpt-6.3-astra"
    console.log(arm,expected,ok,row.sent,row.incomplete)
    if(ok)scores[arm]++
    else console.log(row)
    if(!ok||!Bun.deepEquals(row.sent,arm==="rules"?["finding-diagnosis"]:[]))process.exitCode=1
  }
}
if(lines.size!==1)throw Error("The CLI leaked a distinguishing clue")
console.log("Correct answers with both sources read",scores)
