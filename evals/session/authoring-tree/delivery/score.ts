import {shuffle,type Pair} from "../continuity/compare.ts"
import {tasks} from "./holdout.ts"
import {header} from "../../../../session/assessment.ts"

const read=(name:string)=>Bun.file(import.meta.dir+"/"+name+".json").json()
const rows=shuffle<Pair>(await read("authors"))
const grades:{number:number,points:number[],reason:string}[]=await read("grades")
const blind=await read("blind")
const usage:{tokens:number,requests:number}[]=Object.values(await read("routing"))
if (rows.length!==tasks.length*2 || rows.length!==grades.length || rows.length!==blind.length) throw Error("Size")
const sections=(await Bun.file(import.meta.dir+"/static/control.md").text()).split(/(?=^## )/m).slice(1).map(s=>s.trim())
const common=rows.find(r=>r.arm==="skill")!.systemCharacters-header.length-sections.join("\n").length
for(const arm of ["skill","tree"]){
  let points=0, complete=0, missing=0, extra=0, failures=0, chars=0, usd=0
  for(const task of tasks) {
    const i=rows.findIndex(r=>r.arm===arm&&r.task===task.id)
    const row=rows[i]!, grade=grades.find(g=>g.number===i+1)
    if(!grade || grade.points.length!==3 || !grade.points.every(x=>x===1||x===0) ||
      blind[i].number!==i+1 || blind[i].task!==task.id || blind[i].answer!==row.draft)
      throw Error("Invalid grade for "+task.id)
    const score=grade.points.reduce<number>((s,v)=>s+v,0)
    if(row.failure && score)throw Error("Failed answer received credit")
    points+=score
    complete+=Number(score===3)
    failures+=Number(!!row.failure)
    missing+=task.needs.filter(n=>!row.sent.includes(n)).length
    extra+=row.sent.filter(n=>!task.needs.some(k=>n===k)).length
    chars+=row.systemCharacters-common-(row.sent.length?header.length:0)
    usd+=row.cost
    console.log(arm,task.id,score,row.sent.join(","),score===3?"":grade.reason)
  }
  console.log(arm,{points,complete,failures,missing,extra,chars,usd})
}
console.log({inputTokens:usage.reduce((s,v)=>s+v.tokens,0),requests:usage.reduce((s,v)=>s+v.requests,0)})
