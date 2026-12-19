// AC 3.1. An unchanged failed experiment remains ineligible.
import { live, save } from "../../../decision.ts"
import { eligibility } from "../../../eligibility.ts"
import { previous } from "../../reference.ts"
import { file, paired, type Case } from "../paired.ts"
import { metrics } from "../metrics.ts"

export async function qualify(folder:string, revision:string, digest:string, field?:string, recovery?:string, turn?:string) {
  const batches = await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file(folder+"/panel-"+i)).text()))
  if (new Bun.CryptoHasher("sha256").update(batches.join("")).digest("hex")!==digest) throw Error("Changed independent cases")
  const cases: Case[] = batches.flatMap(b=>JSON.parse(b))
  if (cases.length!==144 || new Set(cases.map(c=>c.id)).size!==144 ||
      ["request","comment","endorsement"].some(kind=>cases.filter(c=>c.category===kind && c.eligible).length!==24))
    throw Error("Incomplete independent panel")
  const {evaluate} = await paired(previous,revision,field,recovery,turn && recovery ? {turn,recovery}:undefined)
  const rows = await evaluate(cases)
  const snapshot = Bun.file(file(folder+"/independent"))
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
}
