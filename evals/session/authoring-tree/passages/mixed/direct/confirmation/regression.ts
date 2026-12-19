// The independent result stays frozen even when the product changes.
// Report changes by ID, especially newly missing or unwanted invitations.
import { file, paired, type Case } from "../../paired.ts"
import { metrics, type Row } from "../../metrics.ts"
import { candidate } from "./revision.ts"

const folder = "direct/confirmation/"
const cases:Case[] = (await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file(folder+"panel-"+i)).json()))).flat()
const {evaluate} = await paired(candidate)
const rows = await evaluate(cases)
const prior:Row[] = await Bun.file(file(folder+"independent")).json()
if (rows.length!==144 || rows.some((r,i)=>r.id!==prior[i]?.id || r.eligible!==prior[i]?.eligible ||
    !Bun.deepEquals(r.before,prior[i]?.after))) throw Error("Changed confirmation baseline")
const m = metrics(rows)
console.log("Current hook on inspected confirmation cases",m)
if (m.lost.length || m.added.length || m.directOrBlocked.length || rows.some(r=>!r.after.checked) ||
    m.extraUSDPerThousand.upper>=.20) throw Error("Regression since independent confirmation")
