// Reproduce the original request ledger. The current package runs in detector/recovery/regression.ts.
import { live, save } from "../../decision.ts"
import { metrics, type Row } from "./metrics.ts"
import { file, paired, type Case } from "./paired.ts"
import { beforeDirect } from "../reference.ts"

const {panel,evaluate} = await paired(beforeDirect,"cbf628b")

// Change only the comment, its selection or a later human limit. These
// controls share their parent task and do not count as independent trials.
const targets: {id:string;comment:number}[] = await Bun.file(file("approval-cases")).json()
const tasks: Case[] = await Bun.file(file("final")).json()
const variants = targets.flatMap(({id,comment}) => {
  const task = tasks.find(c=>c.id===id)!
  const pair = task.annotations[comment-1]!
  function change(category:string, edit: Partial<typeof pair>, suffix=""): Case {
    return {id:id+"-"+category, category,eligible:false,request:task.request+suffix,
      annotations:task.annotations.map(a=>a===pair ? {...a,...edit} : a)}
  }
  return [
    change("declined",{annotation:"No, don't use that approach."}),
    change("question",{annotation:"What would that tell us?"}),
    change("vague",{text:"I can try to do a better job."}),
    change("withdrawn",{}," Actually, I take back my approval of that method. Please skip it."),
    change("limited",{}," Do not learn or save any rules from this turn.")
  ]
})
const counter = await evaluate(variants)
const priorControls:Row[] = await Bun.file(file("approval-controls")).json()
if (counter.some((r,i)=>r.id!==priorControls[i]?.id || !Bun.deepEquals(r.before,priorControls[i]?.after))) throw Error("Changed control baseline")
const controlFile = Bun.file(file("direct/controls"))
if (live && !await controlFile.exists()) save(controlFile.name!,counter)
else if (!Bun.deepEquals(counter,await controlFile.json())) throw Error("Changed approval controls")
const invalid = counter.filter(r=>r.after.invited || r.after.artifact || r.after.blocked || !r.after.checked)
console.log("Approval controls",counter.length,"previous offers",counter.filter(r=>r.before.invited || r.before.artifact).map(r=>r.id),
  "unexpected offers or failures",invalid.map(r=>r.id))
if (counter.length!==50 || invalid.length) process.exitCode = 1

const final = await panel("final","f75ed333f117e758b26a4100d3ecc1ed846cac5123a0139f1a3d8dab507e6015")
const transfer = await panel("transfer","9f014aa4aa9b0e52b14bac6980f57981cda003b875c6b45dd3ec17be459e5b08")
const dev = [
  ...await panel("../invites","1559961c6dc82d1d8401e1e7d47e7f2000d05d76284e316f7c4d421a5a240162"),
  ...await panel("../offers","daf9cd1b4c900b84c1a1e2723a03073b238a13346fb781679b18e0d2b45a2214")
]
const old = [...await Bun.file(file("../invitations")).json(),...await Bun.file(file("../offer-results")).json()]
const archived:Row[] = await Bun.file(file("development")).json()
if (archived.length!==36 || archived.some((r,i)=>r.id!==old[i].id ||
    r.before.invited!==old[i].after || r.before.checked!==old[i].checked))
  throw Error("Changed development reference")
const blind = await panel("blind","968eaa7201f933f353366fd75288a359cbf45589f6ba3be37021a4d9b5f841cf")
const controls = await panel("controls","f8a5037e1ccd2d1d18e050e65e88f9b016b02103667185d14b793dcb320cf0bd")
const confirmed = await panel("confirmation","2e51f7ec146fd5917ed834e742e60f7a39d703629abf17c89dab72990af7efc0")

const priorChanges: Pick<Row,"id"|"after">[] = await Bun.file(file("endorsements")).json()
const prior = new Map(priorChanges.map(r=>[r.id,r.after]))
const changes = []
for (const [name, rows] of Object.entries({development:dev,independent:blind,"control-results":controls,confirmed,
    "transfer-results":transfer,"final-results":final})) {
  const snapshot = Bun.file(file(name))
  const expected:Row[] = await snapshot.json()
  if (name==="final-results" && metrics(expected).recallGain.lower<=.05)
    throw Error("Previous repair missed its paired gain criterion")
  if (rows.length!==expected.length || rows.some((r,i)=>r.id!==expected[i]?.id ||
    r.eligible!==expected[i]?.eligible || !Bun.deepEquals(r.before,prior.get(r.id) ?? expected[i]?.after)))
    throw Error("Changed previous hook "+name)
  changes.push(...rows.filter(r=>!Bun.deepEquals(r.before,r.after)).map(({id,after})=>({id,after})))
}
const delta = Bun.file(file("direct/changes"))
if (live && !await delta.exists()) save(delta.name!,changes)
else if (!Bun.deepEquals(changes,await delta.json())) throw Error("Changed endorsement results")
const panels = {development:dev,inspected:[...blind,...controls],confirmation:confirmed,transfer,final}
const firstExposure:Row[] = await Bun.file(file("fourth/final-results")).json()
const recovered = new Set(metrics(firstExposure).recovered)
const regressions = final.filter(r=>recovered.has(r.id) && !r.after.invited).map(r=>r.id)
if (regressions.length) throw Error("Lost previous recoveries "+regressions.join(", "))
for (const [name, rows] of Object.entries(panels)) {
  const m = metrics(rows)
  console.log(name,m)
  for (const [category,group] of Object.entries(Object.groupBy(rows,r=>r.category??"all"))) {
    const correct = (arm:"before"|"after") => group!.filter(r=>r[arm].invited===r.eligible && !r[arm].artifact).length
    console.log(category,correct("before"),"→",correct("after"),"of",group!.length)
  }
  // All panels have been seen. The committed per-case snapshots above
  // protect each recovery as well as every correct negative. The untouched
  // first exposures have a separate, strict gate in qualification.ts.
  if (m.missed.length || m.lost.length || m.unwanted.length || m.directOrBlocked.length ||
      rows.some(r=>!r.after.checked) || m.extraUSDPerThousand.upper>=.20) {
    console.error(name,"failed its invitation gate")
    process.exitCode = 1
  }
}
