// Compare the current package to the last independent detectors using
// identical refinements, prompts and recorded model responses in both arms.
import { file, paired, type Case } from "../authoring-tree/passages/mixed/paired.ts"
import { cases } from "../authoring-tree/passages/mixed/detector/cases.ts"
import { field, get, name, panel } from "../authoring-tree/passages/mixed/detector/recovery/precision/targets.ts"
import { metrics, type Row } from "../authoring-tree/passages/mixed/metrics.ts"
import { beforeDiscovery } from "../authoring-tree/passages/reference.ts"
import { model } from "../incremental-plan.ts"

// Keep the rate aligned with the recorded Gemini study. A replay incurs no
// inference charge. An unknown model must never inherit this assumption.
const usdPerMillion = model==="gemini-decision-2" ? 0.10 : undefined
function summary(panel:string, rows:Row[], arm:"before"|"after") {
  const n=rows.length
  const eligible=rows.filter(r=>r.eligible)
  const hits=eligible.filter(r=>r[arm].invited).length
  const requests=rows.map(r=>r[arm].requests).sort((a,b)=>a-b)
  const tokens=rows.reduce((total,r)=>total+r[arm].tokens,0)
  const count=requests.reduce((total,x)=>total+x,0)
  return {
    panel, build:arm==="before" ? beforeDiscovery.slice(0,7) : "current", prompts:n,
    "valid invites":hits+"/"+eligible.length,
    unwanted:rows.filter(r=>r[arm].artifact || !r.eligible && r[arm].invited).length,
    requests:count, "req/prompt":(count/n).toFixed(2), "p95 req":requests[Math.ceil(.95*n)-1],
    checks:rows.reduce((total,r)=>total+r[arm].questions,0),
    "input tokens":tokens,
    "USD/1k prompts":usdPerMillion===undefined ? "unavailable" : (tokens*usdPerMillion/1000/n).toFixed(4)
  }
}
// Pin the changed delivery lengths independently of the decision scores.
// Current invitations include the helper path and the step-specific schema.
const prior="the lint-anything skill and references/session.md"
const helper="bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js"
const invitationDelta=(helper+" with JSON on stdin").length-prior.length+
  "Use action extract with principles [{id, principle, when}]. Record each verified lead using its own source. ".length
const directDelta=("After the requested work, send JSON on stdin to "+helper+".").length-
  ("Use "+prior+" after the requested work.").length+
  "Send action record with id, session, source, principle, scope and synthetic examples (events with one expect label per event). ".length
const fileDelta="Use the packaged helpers in node_modules/@andrueandersoncs/lint-anything/dist/scripts with Bun and JSON on stdin.".length-
  "Use the lint-anything skill. Read references/learning.md and use the packaged helpers.".length
const measured = await Bun.file(import.meta.dir+"/component-cost.json").json()
const comparisons:ReturnType<typeof summary>[]=[]

async function read(folder:string):Promise<Case[]> {
  return (await Promise.all(Array.from({length:12},(_,i)=>Bun.file(file(folder+"panel-"+i)).json()))).flat()
}
const original = [...cases,...await read("detector/recovery/"),...panel]
const expanded = [...original,...await read(name),...await read(name+"validation/")]
if(original.length!==1124 || expanded.length!==1412) throw Error("Incomplete regression set")
for(const mode of ["defaults","combined","narrow"]) {
  const tasks=mode==="defaults" ? cases : mode==="combined" ? expanded.slice(0,-144) : expanded
  const update=mode==="defaults" ? undefined : {turn:await get(mode),recovery:await get("recovery")}
  const {evaluate}=await paired(beforeDiscovery,undefined,update && field,undefined,update)
  const rows=await evaluate(tasks)
  const result=metrics(rows)
  const changed=rows.filter(({before:a,after:b})=>a.artifact!==b.artifact || a.invited!==b.invited ||
    a.direct!==b.direct || a.blocked!==b.blocked || a.characters+(a.direct?directDelta:a.invited?invitationDelta:0)+(a.artifact?fileDelta:0)!==b.characters || a.checked!==b.checked)
  // Count repeated calls too. Replacing an expensive call with a duplicate
  // of a smaller one must still be visible even if the total falls.
  const extra=rows.filter(({before:a,after:b})=>{
    const remaining=[...a.keys]
    return b.requests>a.requests || b.tokens>a.tokens || b.questions>a.questions || b.keys.some(key=>{
      const i=remaining.indexOf(key)
      if(i<0) return true
      remaining.splice(i,1)
      return false
    })
  })
  for(const arm of ["before","after"] as const) comparisons.push(summary(mode==="narrow"?"project":mode,rows,arm))
  console.log(mode,rows.length,result, {changed:changed.map(r=>r.id),extra:extra.map(r=>r.id)})
  // Price new component checks on top of the frozen comparison. Pin the
  // affected prompts, exact new requests and token differences individually.
  const cost=extra.map(r=>[r.id,r.after.keys.filter(k=>!r.before.keys.includes(k)),r.after.tokens-r.before.tokens])
  if(rows.length!==tasks.length || changed.length || !Bun.deepEquals(cost,measured[mode]) ||
    result.after.tokens>result.before.tokens || rows.some(r=>!r.after.checked)) {
    console.table(comparisons)
    throw Error("Changed delivery, missed permission or unexpected inference")
  }
}
console.log("Learning invitations and decision model usage · "+model+" · recorded first prompts")
console.table(comparisons)
console.log("Panels overlap. Unwanted counts prompts with an unexpected practice or file offer.")
console.log(usdPerMillion===undefined ? "No recorded input rate." :
  "Estimated input cost at $"+usdPerMillion.toFixed(2)+" per million tokens. Replay is offline. Agent costs excluded.")
