// AC 3.1. An unchanged failed experiment remains ineligible.
import { live, save } from "../../../decision.ts"
import { eligibility } from "../../../eligibility.ts"
import { previous, firstDirect } from "../../reference.ts"
import { file, paired, type Case } from "../paired.ts"
import { metrics } from "../metrics.ts"

const batches = await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file("direct/panel-"+i)).text()))
if (new Bun.CryptoHasher("sha256").update(batches.join("")).digest("hex")!==
  "aa5061df02de615e5e7aea1f2ff60d3b2d7f7b8b7c9d0be9cfd127daf393acd8") throw Error("Changed independent cases")
const cases: Case[] = batches.flatMap(b=>JSON.parse(b))
const {evaluate} = await paired(previous,firstDirect)
const rows = await evaluate(cases)
const snapshot = Bun.file(file("direct/independent"))
if (live && !await snapshot.exists()) save(snapshot.name!,rows)
else if (!Bun.deepEquals(rows,await snapshot.json())) throw Error("Changed qualification result")
const m = metrics(rows)
for (const [kind,xs] of Object.entries(Object.groupBy(rows,r=>r.category!))) {
  console.log(kind,xs!.filter(r=>r.before.invited).length,"→",xs!.filter(r=>r.after.invited).length,"of",xs!.length)
}
console.log(m)
eligibility("Independent mixed learning",m.eligible===72 && m.ineligible===72 && !m.lost.length &&
  !m.unwanted.length && !m.directOrBlocked.length && rows.every(r=>r.after.checked) &&
  m.recallGain.lower>.05 && m.extraUSDPerThousand.upper<.20)
