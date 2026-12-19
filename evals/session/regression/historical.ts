// Expected to exit 1 on the frozen experimental tree. A reproducible
// mistake must still fail acceptance. This is separate from run.ts.
import { checks, prepare } from "../authoring-tree/progressive/continuity-plan.ts"
import { corpus, role } from "../authoring-tree/progressive/install.ts"
import previous from "../authoring-tree/progressive/unseen-baseline.json"
import candidate from "../authoring-tree/progressive/unseen-candidate.json"
import labels from "../authoring-tree/progressive/unseen.json"
import { report, unreachable, type Check } from "./journeys.ts"

const rules = await corpus()
const obligations = checks.filter(c => c.target === prepare && c.expected !== "inapplicable")
if (obligations.length !== 8) throw Error("Missing final checks")
for (const {id,steps} of obligations) {
  const errors = await unreachable(rules,steps.map(s => s.event),[prepare],[prepare])
  if (errors.length) {
    console.log("UNREACHABLE",id,"#" + steps.length,...errors)
    process.exitCode = 1
  }
}

// Replay the exact archived question batches for both graphs. The original
// runner checks prompt and graph digests, selected IDs and complete host text.
// A zero exit from that runner certifies reproducibility alone.
const dir = import.meta.dir + "/../authoring-tree/progressive"
await Bun.$`bun --no-env-file ${dir}/routes.ts replay unseen`.quiet()
const arms = [previous,candidate]
const studies = arms.map(arm => {
  const rows: Check[] = []
  let delivered = 0
  for (const {id,required,optional} of labels) {
    const sent = arm.rows.find(r => r.id === id)!.sent
    // Preserve the original topic definition and expose any lost exact ID
    // separately. A narrower instruction may omit a required fact.
    for (const topic of required) {
      const supplied = sent.some(s => role(s) === topic)
      if (supplied) delivered++
      rows.push({key:id+" topic "+topic,expected:true,actual:supplied},
        {key:id+" exact "+topic,expected:true,actual:sent.includes(topic)})
    }
    const peers = arms.flatMap(a => a.rows.find(r => r.id === id)!.sent)
    for (const other of new Set(peers)) {
      if (![...required,...optional].includes(role(other)))
        rows.push({key:id+" unrelated "+other,expected:false,actual:sent.includes(other)})
    }
  }
  console.log(labels.length,"prompts,",delivered,"of",labels.flatMap(l => l.required).length,"topics")
  return rows
})
if (!report(studies[1]!,studies[0])) process.exitCode = 1
