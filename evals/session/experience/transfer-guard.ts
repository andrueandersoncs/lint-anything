// Inspect anonymized client receipts and replay the one question that
// prevented a learned child from running on the paired transfer task.
import assert from "node:assert/strict"
import { withModel, type Ask } from "../../../session/model.ts"
import { no, yes } from "../../../session/enforcement.ts"
import input from "./transfer-guard.json"
import { model, url } from "../incremental-plan.ts"

const load = async (suffix:string) => (await Bun.file(import.meta.dir+"/agent-maintenance"+suffix+".jsonl").text())
  .trim().split("\n").map(line=>JSON.parse(line))
const first = await load("-first"), clients = await load("")
assert.equal(first.length,3)
assert(first.every(d=>!d.added))
for (const d of [...first,...clients]) {
  assert(d.status===0 && !d.errors && d.fileOK && d.reported && d.saved && d.decisions.model===model)
}
const training = clients.filter(d=>d.arm==="training")
assert.equal(training.length,6)
const activation = training.findIndex(d=>d.reviews.some((r:{activated:boolean})=>r.activated))
assert(activation>=0 && training[activation].candidates.some((p:{support:number})=>p.support===4))
const next = training[activation+1]
assert(next.guided && !next.preview && next.deliveredVersions.length)
const stock = clients.find(d=>d.arm==="stock"), learned = clients.find(d=>d.arm==="learned")
assert(stock.name===learned.name && stock.sha256===learned.sha256)
assert(stock.preview && !learned.preview && !learned.guided)
async function probe(ask?:Ask) {
  const results = []
  for (const {text,label,omit,score:recorded} of input.data) {
    const event = {kind:"prompt",text,...!omit && {signals:input.signals}}
    const evidence = input.header+"\n"+JSON.stringify([{number:1,event}])
    const score = ask ? (await ask(evidence,input.questions))[0] : recorded
    assert(score!==undefined)
    const decision = yes(score) ? "yes" : no(score) ? "no" : "unknown"
    results.push({label,score,decision})
  }
  console.table(results)
  assert.equal(results[0]?.decision,"unknown")
  assert.equal(results[1]?.decision,"unknown")
  assert.equal(results[2]?.decision,"yes")
  assert(results.slice(-2).every(row=>row.decision==="no"))
}
if (Bun.argv.includes("--live")) {
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert(!process.env.LINT_ANYTHING_SECONDARY_MODEL)
  await withModel(probe,120000)
} else await probe()
