import { random } from "../../../incremental-plan.ts"
import { fresh, scenarios } from "./plan.ts"
import { followup } from "./followup.ts"

type Pair = {family:string,delta:number}
export function interval(pairs:Pair[]) {
  const draw = random(191226)
  const groups = Object.values(Object.groupBy(pairs,p=>p.family))
  const draws = Array.from({length:10_000},()=>{
    const sample = groups.flatMap(()=>groups[draw(groups.length)]!)
    return sample.reduce((n,p)=>n+p.delta,0)/sample.length
  }).sort((a,b)=>a-b)
  return [draws[249],draws[9749]]
}

for(const [file,examples] of [["observations",scenarios(fresh)],["followup",followup]] as const){
  const data:{arm:string,name:string,form:string,verdict:string}[]=await Bun.file(import.meta.dir+"/"+file+".json").json()
  const paired=examples.map(({name,form,label,journey})=>{
    const match=data.filter(d=>d.name===name&&d.form===form)
    if(match.length!==2) throw Error("Missing pair")
    const success=(old:boolean)=>Number(match.find(d=>(d.arm==="original")===old)!.verdict===(label==="quiet"?"inapplicable":label))
    return {family:journey.family, delta:success(false)-success(true)}
  })
  console.log(file,interval(paired))
}
for(const file of ["scores","review","installed"]){
  const scores:Record<string,{tokens:number,requests:number}> = await Bun.file(import.meta.dir+"/"+file+".json").json()
  const rows=Object.values(scores)
  console.log(file,rows.length,rows.reduce((n,b)=>n+b.requests,0),rows.reduce((n,b)=>n+b.tokens,0))
}
