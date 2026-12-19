import {cases} from "../../cases.ts"
import {paired,file,type Case} from "../../../paired.ts"
import {field,original,get,previous,panel,ids,name} from "./targets.ts"
const extra:Case[]=(await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file("detector/recovery/panel-"+i)).json()))).flat()
const first=await Bun.file(file(name+"initial")).json()
const selected=[...cases,...extra,...panel].filter(c=>ids.includes(c.id)||first.result.lost.includes(c.id))
const rows=await (await paired(previous,undefined,field,original,{turn:await get("narrow"),recovery:await get("recovery")},true)).evaluate(selected)
for(const row of rows) {
  console.log("Result",row.id,row.eligible,row.before.invited,row.after.invited)
  if(row.eligible!==row.after.invited) process.exitCode=1
}
