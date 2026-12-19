// Reproduce the original request ledger. The current package runs in detector/recovery/regression.ts.
// The once-unseen cases are now development data. Compare with the exact
// failed candidate, including every previously correct outcome.
import { live, save } from "../../../decision.ts"
import { file, paired, type Case } from "../paired.ts"
import { metrics, type Row } from "../metrics.ts"
import { firstDirect } from "../../reference.ts"

const cases:Case[] = (await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file("direct/panel-"+i)).json()))).flat()
const {evaluate} = await paired(firstDirect,"cbf628b")
const previous: Row[] = await Bun.file(file("direct/independent")).json()
const rows = await evaluate(cases)
if(rows.length!==144 || rows.some((r,i)=>r.id!==previous[i]?.id || r.eligible!==previous[i]?.eligible ||
  !Bun.deepEquals(r.before,previous[i]?.after))) throw Error("Changed frozen hook")
const changes = rows.filter(r=>!Bun.deepEquals(r.before,r.after)).map(({id,after})=>({id,after}))
const m = metrics(rows)
console.log(m)
if (m.lost.length || m.unwanted.length || m.missed.length || m.directOrBlocked.length ||
    rows.some(r=>!r.after.checked) || m.extraUSDPerThousand.upper>=.20) throw Error("Failed mixed regression")
const snapshot = Bun.file(file("direct/regression"))
if (live && !await snapshot.exists()) save(snapshot.name!,changes)
else if (!Bun.deepEquals(changes,await snapshot.json())) throw Error("Changed regression result")
