// Fresh paired probes for the failure cases. Every trial is retained.
// The same fixture can miss the historical failure with fresh model scores.
import { live, save } from "../../../decision.ts"
import { eligibility } from "../../../eligibility.ts"
import { reference } from "../../reference.ts"
import { measure } from "../measure.ts"
import { file, type Case } from "../paired.ts"
import { hash } from "../../../../../../session/rules.ts"

const recheck = Bun.argv[3]==="recheck"
const recovery = recheck || Bun.argv[3]==="recovery" ? await Bun.file(import.meta.dir+"/recovery/candidate.md").text() : undefined
const base = recovery ? "cbf628b9ba54f1e11c624081aec23b94c174031f" : "0c418f2a63da96c4cac6f0c3e2a5e953eb3d15d0"
const path = file(recheck ? "detector/recovery/recheck/timing" : recovery ? "detector/recovery/timing" : "detector/timing")
const probes = ["confirm-5-10","i17","confirm-6-0","spruce","confirm-8-1","confirm-11-5"]
const names = ["../invites","../offers",...[5,6,8,11].map(i=>"direct/confirmation/panel-"+i)]
const cases:Case[] = (await Promise.all(names.map(n=>Bun.file(file(n)).json()))).flat()
const refinement = await Bun.file(".lint-anything/learning/field.md").text()
const plans = probes.map(id=>{
  const {request,annotations,eligible} = cases.find(c=>c.id===id)!
  const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
  return {prompt,digest:hash(prompt),eligible,id}
})
async function run() {
  if (await Bun.file(path).exists() || !(process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY))
    throw Error("Requires fresh output and configured Gemini")
  const frozen = await reference(base)
  const rows = []
  for (const [i,{prompt,...task}] of plans.entries()) {
    const before = ()=>measure(frozen,"reference",task.id,prompt,true,recovery ? refinement : undefined)
    const after = ()=>measure(frozen,"prompt",task.id,prompt,true,refinement,recovery)
    const pair = i%2 ? {before:await before(),after:await after()} : {after:await after(),before:await before()}
    rows.push({...task,...pair})
    console.log(task.id,pair.before.invited,pair.after.invited,pair.after.ms,pair.after.errors)
  }
  save(path,{base,version:hash(refinement+(recovery??"")),rows})
}
if (live) await run()
const results = await Bun.file(path).json()
if (results.base!==base || results.version!==hash(refinement+(recovery??"")) || results.rows.length!==plans.length) throw Error("Changed timing experiment")
let passed = true
for (const [i,plan] of plans.entries()) {
  const r = results.rows[i]
  if (plan.id!==r.id || r.digest!==plan.digest || r.eligible!==plan.eligible) throw Error("Changed task")
  console.log(r.id,"expected",r.eligible,"before",r.before.invited,"after",r.after.invited,"ms",r.after.ms)
  if (r.after.errors.length || r.after.timeout || r.after.invited!==r.eligible) passed=false
}
eligibility("Detector live confirmation",passed)
