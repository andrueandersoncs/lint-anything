import { beforeDiscovery } from "../../../../reference.ts"
import {paired,file,type Case} from "../../../paired.ts"
import {cases} from "../../cases.ts"
import {metrics} from "../../../metrics.ts"
import {live,save} from "../../../../../decision.ts"
import {previous,field,original,get,name,panel,ids} from "./targets.ts"
const first:Case[]=(await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file("detector/recovery/panel-"+i)).json()))).flat()
const all=[...cases,...first,...panel]
if(all.length!==1124 || new Set(all.map(r=>r.id)).size!==1124) throw Error("Incomplete population")
const narrow=Bun.argv[3]==="narrow"
const update={turn:await get(narrow?"narrow":"combined"),recovery:await get("recovery")}
const {evaluate}=await paired(previous,beforeDiscovery,field,original,update)
const rows=await evaluate(all)
const result=metrics(rows)
const changed=rows.filter(r=>r.before.invited!==r.after.invited)
console.log(result)
const snapshot=Bun.file(file(name+(narrow?"narrow-regression":"regression")))
const report={result,changed}
if(live && !await snapshot.exists()) save(snapshot.name!,report)
else if(!Bun.deepEquals(report,await snapshot.json())) throw Error("Changed comparison")
if(!Bun.deepEquals(changed.map(r=>r.id),ids) || result.missed.length || result.unwanted.length ||
  result.directOrBlocked.length || result.extraUSDPerThousand.upper>=.2 || rows.some(r=>!r.after.checked))
  throw Error("Regressed or incomplete")
