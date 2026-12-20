// Keep the original missing-directory case separate from the search
// for an applicable parent. Every body sees identical inputs.
import {variants} from "./variants.ts"
import {cases,input} from "../findings/practices.ts"
import {recorded,live} from "../../authoring-tree/decision.ts"
import {replay,quietReport} from "../../../../session/replay.ts"
import type {Rule} from "../../../../session/types.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/lookup/study")
const c=cases.find(c=>c.id==="finding-rule")!
const task=input(c)
const outcomes=[]
for(const [body,yes,no] of variants) {
  const r:Rule={id:c.id,match:c.match,evidence:["prompt"],checkEvidence:["stop"],enforce:{event:"stop"},
    body,criteria:{true:yes,false:no}}
  const report=quietReport()
  try {
    await replay([r],new Map([[r.id,task.examples]]),ask,report,"lookup")
  } catch(error) {
    if(!(error instanceof Error)||!error.message.endsWith(" unexpected prefix decisions"))throw error
  }
  outcomes.push(report.map(row=>row.split(" | ").at(-1)))
}
const file=Bun.file(import.meta.dir+"/study-outcomes.json")
if(live&&!await file.exists())await Bun.write(file,JSON.stringify(outcomes,null,2)+"\n")
if(!Bun.deepEquals(await Bun.file(file.name!).json(),outcomes))throw Error("Changed wording outcomes")
console.log("Wording variants",outcomes.length)
