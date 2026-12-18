import {shuffle, type Pair} from "../continuity/compare.ts"
import {tasks as initial} from "./cases.ts"
import {here} from "../decision.ts"
import {tasks as fresh} from "./confirmation.ts"
import {tasks as operations} from "./operations.ts"
for (const [path,tasks] of [["skill-use/",initial],["skill-use/followup/",fresh],["skill-use/operations/",operations]] as const) {
  const read=(key:string)=>Bun.file(here(path+key+".json")).json()
  const grades:{number:number;points:number[];reason:string}[]=await read("grades")
  const authors:Pair[]=await read("authors")
  const rows=shuffle(authors)
  const blind=await read("blind")
  if(grades.length!==24||rows.length!==24)throw Error("Incomplete grading")
  for(const arm of ["skill","tree"]){
    let points=0,max=0,complete=0
    for(const [i,r] of rows.entries()){
      if(r.arm!==arm)continue
      const task=tasks.find(t=>t.id===r.task)!
      const grade=grades.find(g=>g.number===i+1)!
      if(grade.points.length!==task.rubric.length || !grade.points.every(n=>n===1||n===0) ||
        blind[i].answer!==r.draft||blind[i].task!==r.task||blind[i].number!==grade.number)throw Error(r.task)
      points+=grade.points.reduce<number>((a,b)=>a+b,0)
      max+=grade.points.length
      if(grade.points.every(Boolean))complete++
      console.log(r.task,grade.points.join(""),grade.points.every(Boolean)?"":grade.reason)
    }
    console.log(arm,{points,max,complete})
  }
  console.log({cost:rows.reduce((s,r)=>s+r.cost,0),failures:rows.filter(r=>r.failure).length})
}
