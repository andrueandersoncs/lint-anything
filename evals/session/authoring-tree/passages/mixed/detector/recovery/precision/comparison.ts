import { beforeDiscovery } from "../../../../reference.ts"
// Compare the fresh qualification with the immediate predecessor as well.
// The candidate arm must reproduce every request in the frozen comparison.
import { eligibility } from "../../../../../eligibility.ts"
import { paired,file,type Case } from "../../../paired.ts"
import { metrics, type Row } from "../../../metrics.ts"
import { live,save } from "../../../../../decision.ts"
import { previous,name,field,original,get } from "./targets.ts"

const validation=Bun.argv[3]==="validation"
const directory=name+(validation?"validation/":"")
const frozen:Row[]=await Bun.file(file(directory+"independent")).json()
const inputs:Case[]=(await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file(directory+"panel-"+i)).json()))).flat()
const narrow=validation || Bun.argv[3]==="narrow"
const update={turn:await get(narrow?"narrow":"combined"),recovery:await get("recovery")}
const {evaluate}=await paired(previous,beforeDiscovery,field,original,update,Bun.argv.includes("trace"))
const rows=await evaluate(inputs)
if(rows.length!==144 || rows.some((r,i)=>r.id!==frozen[i]?.id || r.eligible!==frozen[i]?.eligible ||
    (!narrow || validation) && !Bun.deepEquals(r.after,frozen[i]!.after))) throw Error("Changed fresh comparison")
const report={result:metrics(rows),changes:rows.filter(r=>r.after.invited!==r.before.invited || r.after.artifact!==r.before.artifact)}
console.log(report.result)
const snapshot=Bun.file(file(directory+(narrow && !validation?"repair":"comparison")))
if(live && !await snapshot.exists()) save(snapshot.name!,report)
else if(!Bun.deepEquals(report,await snapshot.json())) throw Error("Changed results versus predecessor")
eligibility("Paired predecessor comparison",rows.every(r=>r.after.checked) &&
  !report.result.lost.length && !report.result.added.length && !report.result.directOrBlocked.length)
