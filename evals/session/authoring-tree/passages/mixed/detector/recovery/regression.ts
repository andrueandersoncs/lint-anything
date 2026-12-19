// Historical ledger. The current package runs against both panels in precision/regression.ts.
import { paired, file } from "../../paired.ts"
import { cases } from "../cases.ts"
import { metrics } from "../../metrics.ts"
import { live,save } from "../../../../decision.ts"
const candidate = await Bun.file(import.meta.dir+"/candidate.md").text()
const recheck = Bun.argv[3]==="recheck"
const {evaluate} = await paired("cbf628b9ba54f1e11c624081aec23b94c174031f",recheck ? "b0dbe73" : "87adcb5",
  await Bun.file(".lint-anything/learning/field.md").text(),candidate)
const extra = recheck ? (await Promise.all(Array.from({length:12},(_,i)=>
  Bun.file(file("detector/recovery/panel-"+i)).json()))).flat() : []
const rows = await evaluate([...cases,...extra])
const m = metrics(rows)
const changed = rows.filter(r=>!Bun.deepEquals(r.before,r.after))
const report = {metrics:m,changed}
console.log(m,changed.map(r=>r.id))
const path = file(recheck ? "detector/recovery/recheck/regression" : "detector/recovery/regression")
if (live && !await Bun.file(path).exists()) save(path,report)
else if (!Bun.deepEquals(report,await Bun.file(path).json())) throw Error("Changed recovery replay")
if (recheck) {
  const strict = await Bun.file(file("detector/recovery/recheck/strict")).json()
  if (rows.length!==980 || !Bun.deepEquals(strict.metrics.lost,["i17"])) throw Error("Changed regression panel")
} else if (!Bun.deepEquals(m.recovered,["confirm-8-1","confirm-11-5"])) throw Error("Unexpected change")
if (m.lost.length || m.missed.length || m.unwanted.length || m.directOrBlocked.length ||
    rows.some(r=>!r.after.checked) || m.extraUSDPerThousand.upper>=.20) throw Error("Failed recovery gate")
