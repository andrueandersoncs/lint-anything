// Decode the independently graded answers only after grading both arms.
import { shuffle } from "../continuity/compare.ts"
import baseline from "./unseen-baseline.json"
import candidate from "./unseen-candidate.json"
import tasks from "./unseen.json"
import scores from "./unseen-scores.json"
import grades from "./grades.json"
import drafts from "./plans.json"
import blind from "./blind.json"
import { role } from "./install.ts"

const sum = (a:number[]) => a.reduce((s,x)=>s+x,0)
const items = shuffle(drafts)
if (items.length!==grades.length || items.length!==blind.length) throw Error("Missing grades")
const answers = items.map((d,i)=>{
  const g=grades[i]!, b=blind[i]!
  if (g.number!==i+1 || b.number!==i+1 || b.id!==d.id || b.draft!==d.draft ||
      g.scores.length!==2 || g.scores.some(x=>x!==0 && x!==1)) throw Error("Unpaired grade")
  return {...d,facts:sum(g.scores)}
})
const arms = Object.entries({baseline,candidate}).map(([arm,report])=>{
  const requests=report.rows.flatMap(r=>r.calls.map(k=>scores[k as keyof typeof scores]))
  const positive=tasks.filter(t=>t.required.length).map(t=>{
    const row=report.rows.find(r=>r.id===t.id)!
    const matching=answers.filter(a=>a.id===t.id && a.arm===arm)
    if(matching.length!==1)throw Error("Unpaired response")
    const {facts,cost}=matching[0]!
    const optional=row.sent.filter(id=>t.optional.includes(role(id)))
    const required=t.required.filter(id=>row.sent.includes(id))
    return {id:t.id,clean:+(!row.missing.length&&!row.extras.length),facts,cost,
      strict:required.length,exact:+(required.length===t.required.length&&!row.extras.length),optional:optional.length}
  })
  console.log(arm,{
    clean:sum(positive.map(p=>p.clean)), strictRoles:sum(positive.map(p=>p.strict)),
    strictClean:sum(positive.map(p=>p.exact)),optional:sum(positive.map(p=>p.optional)),
    characters:sum(report.rows.map(r=>r.characters)),bodies:sum(report.rows.map(r=>r.sent.length)),
    calls:sum(requests.map(r=>r.requests)),tokens:sum(requests.map(r=>r.tokens)),
    facts:sum(positive.map(p=>p.facts)),both:positive.filter(p=>p.facts===2).length,
    cost:sum(positive.map(p=>p.cost))
  })
  return positive
})
let seed=18621
for(const metric of ["clean","facts"] as const){
  const delta=arms[0]!.map((r,i)=>(arms[1]![i]![metric]-r[metric])/(metric==="facts"?2:1))
  const draw=()=>delta[Math.floor((seed=seed*16807%2147483647)/2147483647*delta.length)]!
  const simulated=Array.from({length:10_000},()=>100*sum(delta.map(draw))/delta.length).sort((a,b)=>a-b)
  console.log(metric,100*sum(delta)/delta.length,simulated[249],simulated[9749],
    "wins",delta.filter(x=>x>0).length,"losses",delta.filter(x=>x<0).length)
}
for(const name of ["installed","installed-files"]){
  const batches=await Bun.file(import.meta.dir+"/"+name+"-scores.json").json()
  for(const suffix of ["","-checked"]){
    const rows:{requests:string[],id:string,kind:string,invited:boolean,fileReview:boolean}[]=await Bun.file(import.meta.dir+"/"+name+suffix+".json").json()
    const requests=rows.flatMap(r=>r.requests.map(k=>batches[k]))
    console.log(name+suffix,sum(requests.map(r=>r.requests)),sum(requests.map(r=>r.tokens)),
      "file prompts",rows.filter(r=>r.fileReview).length,"invitations",rows.filter(r=>r.invited).length)
  }
}
