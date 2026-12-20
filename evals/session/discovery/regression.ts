// Compare the current package to the last independent detectors using
// identical refinements, prompts and recorded model responses in both arms.
import { file, paired, type Case } from "../authoring-tree/passages/mixed/paired.ts"
import { cases } from "../authoring-tree/passages/mixed/detector/cases.ts"
import { field, get, name, panel } from "../authoring-tree/passages/mixed/detector/recovery/precision/targets.ts"
import { metrics } from "../authoring-tree/passages/mixed/metrics.ts"
import { beforeDiscovery } from "../authoring-tree/passages/reference.ts"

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
    a.direct!==b.direct || a.blocked!==b.blocked || a.characters!==b.characters || a.checked!==b.checked)
  const extra=rows.filter(({before:a,after:b})=>b.keys.some(key=>!a.keys.includes(key)) || b.requests>a.requests)
  console.log(mode,rows.length,result, {changed:changed.map(r=>r.id),extra:extra.map(r=>r.id)})
  if(rows.length!==tasks.length || changed.length || extra.length || rows.some(r=>!r.after.checked))
    throw Error("Changed delivery, missed permission or unexpected inference")
}
