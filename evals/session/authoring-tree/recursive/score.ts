const read = (name:string) => Bun.file(import.meta.dir + "/" + name + ".json").json()
const sum = (a:number[]) => a.reduce((s,x) => s+x, 0)
function difference(changes: number[]) {
  // Keep all three rubric items in a task together on each paired resample.
  let seed = 2749
  const sample = () => changes[Math.floor((seed = seed*16807%2147483647)/2147483647*changes.length)]!
  const fraction = (points: number) => +(100*points/(changes.length*3)).toFixed(2)
  const samples = Array.from({length:10000},() => sum(changes.map(sample))).sort((a,b)=>a-b)
  return [sum(changes),samples[249]!,samples[9749]!].map(fraction)
}

type Grade = {number:number,points:number[],reason:string}
import { answers } from "./plans.ts"
import { tasks } from "../full/holdout.ts"
import { comparison } from "./rank.ts"
async function evaluate(answers:typeof comparison, arms:string[], name:string) {
  const grades:Grade[] = await read(name)
  if (grades.length !== answers.length) throw Error("Missing grades")
  const results = answers.map((r,i)=>{
    const g = grades.find(g=>g.number===i+1)
    if (!g || !g.reason || g.points.length!==3 || g.points.some(p=>p!==0 && p!==1) ||
      (!!r.failure!==!r.draft) || (r.failure && sum(g.points))) throw Error("Invalid grade "+(i+1))
    return {...r,score:sum(g.points)}
  })
  const scores = arms.map(arm=>{
    const rows = tasks.map(({id})=>results.find(r=>r.arm===arm && r.task===id)!)
    const points = rows.map(r=>r.score)
    console.log(arm,{points:sum(points),complete:points.filter(x=>x===3).length,
      failed:rows.filter(r=>r.failure).length,characters:sum(rows.map(r=>r.characters))})
    return points
  })
  for (let j=0;j<arms.length;j++) for (let i=j+1;i<arms.length;i++)
    console.log(arms[i]+" minus "+arms[j], difference(scores[i]!.map((s,k)=>s-scores[j]![k]!)))
  for (const [k,{id}] of tasks.entries()) console.log(id,...scores.map(a=>a[k]))
  if (name === "rank-grades") {
    const changed = tasks.map(({id})=>new Set(answers.filter(a=>a.task===id).map(a=>a.digest)).size>1)
    console.log("Changed selections", changed.filter(Boolean).length, scores.map(a=>sum(a.filter((_,i)=>changed[i]))))
  }
}
await evaluate(answers,["original","tree","recursive"],"grades")
await evaluate(comparison,["tree","ranked"],"rank-grades")
