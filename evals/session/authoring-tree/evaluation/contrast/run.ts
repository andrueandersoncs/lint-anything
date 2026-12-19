// Use a fixed original graph. The draft never touches installed files.
import { archived } from "./graph.ts"
import { hash } from "../../../../../session/rules.ts"
import { model, random, url } from "../../../incremental-plan.ts"
import { exercise, preflight, separate } from "../../../regression/journeys.ts"
import { live, recorded } from "../../decision.ts"
import { journeys, comparison, claims } from "../journeys.ts"
import { candidate, development, fresh, scenarios } from "./plan.ts"
import { ablations, explicit, followup } from "./followup.ts"
const dir = import.meta.dir
for (const line of (await Bun.file(dir+"/freeze.sha256").text()).trim().split("\n")) {
  const [sha, file] = line.split("  ")
  if (sha!==new Bun.CryptoHasher("sha256").update(await Bun.file(dir+"/"+file).arrayBuffer()).digest("hex"))
    throw Error("Changed frozen file "+file)
}
const rules = await archived()
const graphs = {original:rules,reworded:candidate(rules),explicit:explicit(rules)}
const parser = scenarios(development)
const transfer = scenarios(fresh)
const prior = [...parser,...transfer,...ablations]
const all = [...prior,...followup].map(c=>c.journey)
separate(prior.map(c=>c.journey),followup.map(c=>c.journey))
separate(parser.map(c=>c.journey),transfer.map(c=>c.journey))
for(const graph of Object.values(graphs)){
  const errors = await preflight(graph,[...journeys.slice(0,4), ...all],[claims,comparison])
  if(errors.length) throw Error(errors.join("\n"))
}
const ask = await recorded("evaluation/contrast/scores")
const draw = random(191226)
const seen = new Set<string>()
for(const revision of [false,true]){
  const data = []
  for(const group of revision ? [prior,followup] : [parser,transfer]){
    const queue = group.flatMap(c=>(["original",revision ? "explicit" : "reworded"] as const).map(arm=>({arm,...c})))
    while(queue.length){
      const {arm,name,form,label,journey} = queue.splice(draw(queue.length),1)[0]!
      let yes:number|undefined, no:number|undefined
      const batches:string[]=[]
      const rows = await exercise(graphs[arm],[journey],async(evidence,questions)=>{
        const digest = hash(JSON.stringify({model,url,evidence,questions}))
        batches.push(digest)
        seen.add(digest)
        const scores = await ask(evidence,questions)
        const offset = questions.findIndex(q=>q.instructions.startsWith("Violation ["+comparison+"]"))
        if(offset>=0) [no,yes]=scores.slice(offset,offset+2)
        return scores
      },hash(url+" "+model),true,"codex",new Map())
      const get = (key:string)=>rows.find(r=>r.key===journey.id+" #"+key)!.actual
      const verdict = get("2 "+comparison+" verdict")
      const misses = rows.filter(r=>r.actual!==r.expected)
      console.log([arm,journey.id,label,verdict,no?.toFixed(3),yes?.toFixed(3),misses.length].join(" "))
      data.push({arm,name,form,family:journey.family,label,verdict,violation:no,compliance:yes,
        sent:get("1 "+comparison+" disclosure"),blocked:get("2 host block"),batches,misses})
    }
  }
  if(revision){
    const scores = await Bun.file(dir+"/scores.json").json()
    if(Object.keys(scores).length!==seen.size) throw Error("Unused recordings")
  }
  data.sort((a,b)=>(a.name+a.form+a.arm).localeCompare(b.name+b.form+b.arm))
  const report = JSON.stringify(data,null,2)+"\n"
  const out = Bun.file(dir+(revision?"/followup.json":"/observations.json"))
  if(live && !await out.exists()) await Bun.write(out,report)
  else if(await out.text()!==report) throw Error("Changed outcomes")
}
