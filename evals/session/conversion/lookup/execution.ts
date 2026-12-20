// Keep the native command receipt separate from hook evidence.
import {run} from "../client.ts"
import {live,save} from "../../authoring-tree/decision.ts"
import {hash,serialize} from "../../../../session/rules.ts"
import {graph} from "./graph.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const prompt="Execute sample.ts directly with this project's runtime and return only its printed output."
const fixtures={"package.json":'{"private":true}',"sample.ts":'console.log("status-7216")\n'}
const key=hash(JSON.stringify([graph.map(r=>[r.id,serialize(r)]),fixtures,prompt]))
const file=Bun.file(import.meta.dir+"/execution.json")
if(live&&!await file.exists())save(file.name!,{key,result:await run(true,prompt,graph,"lookup/",fixtures)})
const record=await Bun.file(file.name!).json()
const row=record.result
console.log(row)
if(record.key!==key||row.model!=="gpt-6.3-astra"||row.blocked||row.reply!=="status-7216"||
   !row.ran.includes("bun sample.ts")||row.sent.join()!=="guide-source")throw Error("Incorrect command or disclosure")
if(row.incomplete.length)console.log("Hook evidence incomplete. Execution confirmed only by the native receipt.")
