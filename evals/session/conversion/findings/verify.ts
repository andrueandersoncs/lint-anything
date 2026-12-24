import {original} from "../sources.ts"
import turn from "./turn.json"
import { parseRule } from "../../../../session/rules.ts"
import { cases,reference,input } from "./practices.ts"
import { recorded,save,live } from "../../authoring-tree/decision.ts"
import { convert } from "../../../../session/conversion.ts"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { skill } from "../cases.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const base=process.cwd()
const root=await mkdtemp(join(tmpdir(),"conversion-proof-"))
const ask=await recorded("../conversion/findings/verification")
try {
  for(const path of [reference,skill]) await Bun.write(join(root,path),await original(path))
  process.chdir(root)
  // The original recording supplies only the parent wording. The current
  // graph derives the router identity from the current event scope.
  const localParent = Bun.YAML.parse(turn[0]!.markdown.split("---")[1]!)
  if (!localParent || typeof localParent !== "object" || !("match" in localParent) ||
      typeof localParent.match !== "string") throw Error("Missing parent wording")
  const windowed=input(cases.find(c=>c.id==="finding-count")!).practice
  const draft=await convert({action:"draft",consent:true,practices:[{...windowed,
    path:[{match:localParent.match,evidence:["prompt"]}]}]},ask)
  if (!("candidates" in draft) || draft.rules?.length !== 2) throw Error("Missing conversion path")
  const [router,leaf] = draft.rules.map(r => parseRule(r.id, r.markdown))
  if (router?.match !== localParent.match || leaf?.id !== windowed.id || leaf?.parents?.[0] !== router?.id ||
      ![router,leaf].every(r => Bun.deepEquals(r?.evidence,["prompt"])))
    throw Error("Lost prompt scope")
  const verified=[]
  for(const row of cases) {
    const {id}=row
    try {
      const task=input(row)
      // Keep the broader original parent for the withheld path case so a
      // narrower report format condition cannot mask the verdict failure.
      if(id==="finding-rule"){
        task.practice={...task.practice,path:[{
          match:localParent.match,evidence:["prompt"]
        }]}
      }
      const selected=await convert(task,ask)
      if (id==="finding-rule")throw Error("Review newly resolved path check")
      if (!("digest" in selected)) throw Error("Missing verification")
      verified.push(selected)
      console.log(id,"verified")
    } catch(err) {
      if(id!=="finding-rule" || !(err instanceof Error) || err.message!=="No exact development candidate for verdicts")throw err
      console.log(id,"withheld",err.message)
    }
  }
  if (verified.length!==3) throw Error("Unverified practice")
  for (const path of [reference,skill]) await Bun.file(path).delete()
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
