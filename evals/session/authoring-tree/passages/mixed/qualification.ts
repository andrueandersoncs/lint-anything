// AC 3.1. Keep the outcomes obtained before inspecting each independent
// panel. A later successful replay cannot qualify a failed blind trial.
import { eligibility } from "../../eligibility.ts"
import { metrics, type Row } from "./metrics.ts"

const read = (name:string) => Bun.file(import.meta.dir+"/"+name+".json")
async function original(revision:string, panel:string, digest:string) {
  const raw = await read(revision+"/"+panel).text()
  if (new Bun.CryptoHasher("sha256").update(raw).digest("hex")!==digest)
    throw Error("Changed study "+revision+"/"+panel)
  const rows:Row[] = JSON.parse(raw)
  const replay:Row[] = await read(panel).json()
  if (replay.length!==rows.length || rows.some((r,i) => {
    const current = replay[i]!
    return r.id!==current.id || r.eligible!==current.eligible || r.category!==current.category ||
      !Bun.deepEquals(r.before,current.before)
  })) throw Error("Changed paired reference "+panel)
  return rows
}

const panels = {
  first: [
    ...await original("first","independent","24c2e271c83cfda69de58217ea4c1a17f78f4b6df69be2671095dc6a334473ae"),
    ...await original("first","control-results","3cce89e7dd905527dc3a298f624f8cb143de984953adc4b5f9fba6fd328aaf00")
  ],
  second: await original("second","confirmed","3f222b20d6a3c09d75af1bab0dad23bc10bf4daa0aaec5d09e0327ae1e37e192"),
  third: await original("third","transfer-results","8799633a9d22a527ddcfed03767229987acf9d5471ca624fff2f647841487786"),
  fourth: await original("fourth","final-results","0ec6e4c219fa1ced0f095fe364404c40cc52cb6aa14cb2d182ef00d7002c22d1")
}
for (const [revision,rows] of Object.entries(panels)) {
  const m = metrics(rows)
  console.log(revision,m)
  eligibility("Mixed invitation first exposure "+revision, !m.lost.length && !m.unwanted.length &&
    !m.directOrBlocked.length && m.recallGain.lower>.05 && m.extraUSDPerThousand.upper<.20)
}
