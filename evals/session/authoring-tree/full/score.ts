import { tasks as primary, controls } from "./holdout.ts"
import { shuffle } from "../continuity/compare.ts"
import { tasks as supplement } from "./supplement/tasks.ts"
import type { Answer } from "./run.ts"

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
const arms = ["original","all","tree"] as const
const labels = await read("expected")
const deliveries: Record<string,Delivery> = await read("deliveries")
const sent = await read("supplement/sent")
for (const prefix of ["","plain-","supplement/"]) {
  const extra = prefix === "supplement/"
  const tasks = extra ? supplement : primary
  const complete = extra ? supplement.map(t=>sent[t.id].includes(t.required)) :
    primary.map(t=>labels[t.id].required.every((id:string)=>deliveries[t.id]!.sent.includes(id)))
  const plans: Answer[] = shuffle(await read(prefix==="plain-" ? "plain" : prefix+"authors"))
  const blind: {number:number,task:string,answer:string}[] = await read(prefix+"blind")
  const grades: Grade[] = await read(prefix+"grades")
  if ([plans,blind,grades].some(rows => rows.length !== tasks.length*3)) throw Error("Missing rows")
  const results = plans.map((a,i) => {
    const b = blind[i]!, g = grades.find(g=>g.number===i+1)
    if (!g || b.number !== i+1 || b.task!==a.task || b.answer!==a.draft ||
        !g.reason || g.points.length !== 3 || g.points.some(p=>p!==0&&p!==1) ||
        (!!a.failure !== !a.draft) || (a.failure && sum(g.points))) throw Error("Invalid grade "+(i+1))
    return {...a, score:sum(g.points)}
  })
  console.log(extra ? "Supplement" : prefix ? "Plain text" : "Original contract", complete.filter(Boolean).length, "fully routed")
  const scores = arms.map(arm => {
    const rows = tasks.map(({id}) => results.find(r=>r.arm===arm&&r.task===id)!)
    const score = rows.map(r => r.score)
    console.log(arm,{points:sum(score),whenFullyRouted:sum(score.filter((_,i)=>complete[i])),complete:score.filter(x=>x===3).length,
      failed:rows.filter(r=>r.failure).length,characters:sum(rows.map(r=>r.characters)),
      input:sum(rows.map(r=>r.input)),hostUSD:+sum(rows.map(r=>r.cost)).toFixed(4)})
    return score
  })
  for (const [i,j] of [[1,0],[2,1],[2,0]] as const) {
    console.log(arms[i]+" minus "+arms[j],difference(scores[i]!.map((s,k)=>s-scores[j]![k]!)))
  }
  for (const [k,{id}] of tasks.entries()) console.log(id,...scores.map(a=>a[k]))
}
type Delivery = {matched:string[],sent:string[],checks:string[]}
const requests: {tokens:number,requests:number,scores:(null|number)[]}[] = Object.values(await read("routing"))
const rows = primary.map(t=>deliveries[t.id]!)
console.log({silentTasks: rows.filter(d=>!d.sent.length).length,
  overflow:rows.filter(d=>d.matched.some(id=>!d.sent.includes(id))).length,
  unsolicited:controls.filter((_,i)=>deliveries["control-"+(i+1)]!.sent.length).length,
  requests:sum(requests.map(r=>r.requests)), tokens:sum(requests.map(r=>r.tokens)),
  missing:requests.filter(r=>r.scores.includes(null)).length})
