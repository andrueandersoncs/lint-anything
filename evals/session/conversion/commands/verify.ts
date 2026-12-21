import {original} from "../sources.ts"
import { items } from "../inventory.ts"
import { cases,fileFor,input } from "./practices.ts"
import { challenges } from "./final.ts"
import { recorded,save,live } from "../../authoring-tree/decision.ts"
import { convert } from "../../../../session/conversion.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { guide,skill } from "../cases.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const base=process.cwd()
const root=await mkdtemp(join(tmpdir(),"conversion-proof-"))
const ask=await recorded("../conversion/commands/verification")
try {
  for(const path of [guide,skill]) await Bun.write(join(root,path),await original(path))
  process.chdir(root)
  const verified=[]
  for(const row of cases) {
    const [id,line]=row
    const item=items.find(i=>"file" in i.source && i.source.file===fileFor(line)&&i.source.line===line)
    if(!item)throw Error("Missing source "+id)
    if(item.result!=="candidate"){
      if(item.interpretation!=="suggested")throw Error("Missed operational definition "+id)
      console.log("Suggested for interpretation review",id)
    }
    try {
      const selected=await convert(input(row,item.source,challenges[id]!),ask)
      if (!("digest" in selected)) throw Error("Missing verification")
      verified.push(selected)
      console.log(id,"verified")
    } catch(err){console.log(id,err instanceof Error?err.message.slice(0,100):"unknown");process.exitCode=1}
  }
  if (verified.length!==cases.length) throw Error("Unverified practice")
  for (const path of [guide,skill]) await Bun.file(path).delete()
  const receipt=await convert({action:"transfer",consent:true,verified},ask)
  if(!("result" in receipt)||receipt.result!=="replayed") throw Error("Incomplete replay")
  const file=Bun.file(import.meta.dir+"/branches.json")
  const graph=Array.from(new Map(verified.flatMap(v=>v.rules).map(r=>[r.id,r])).values())
  if(live&&!await file.exists())save(file.name!,graph)
  if(!Bun.deepEquals(graph,await Bun.file(file.name!).json()))throw Error("Changed branch")
  console.log("Joint replay",graph.length,"nodes",receipt.report.length,"traces")
} finally {
  process.chdir(base)
  await rm(root,{recursive:true,force:true})
}
