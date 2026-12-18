// Tool-free transfer. Use only the complete bodies the Claude adapter emitted.
// Do not give authors reference answers, labels, source files or the other arm.
import { header } from "../../../../session/assessment.ts"
import { hash } from "../../../../session/rules.ts"
import { shuffle } from "../continuity/compare.ts"
import { live, save } from "../decision.ts"
import { author, model } from "../full/author.ts"
import { corpus as baseline } from "../release/install.ts"
import { corpus } from "./install.ts"

const path = (file:string) => import.meta.dir+"/"+file+".json"
const tasks:{id:string,prompt:string,facts:string[],required:string[]}[] = await Bun.file(path("unseen")).json()
const contract="You are a coding assistant for a project using lint-anything. Answer the user's actual question concisely, including precise commands or examples when relevant. No tools are available. Explain what to do without claiming execution. Aim for 180 words or fewer."
const bodies = await Promise.all([baseline(),corpus()])
const arms = ["baseline","candidate"] as const
type Arm=typeof arms[number]
type Item = Awaited<ReturnType<typeof author>> & {arm:Arm,id:string,digest:string}
const rows:Item[] = await Bun.file(path("plans")).exists()?await Bun.file(path("plans")).json():[]
const routing = await Promise.all(arms.map(arm=>Bun.file(path("unseen-"+arm)).json() as Promise<{rows:{id:string,sent:string[],characters:number}[]}>))
const queue=shuffle(tasks.filter(t=>t.required.length)).flatMap((t,i)=>
  (i%2?[1,0]:[0,1]).map(idx=>{
    const row=routing[idx]!.rows.find(r=>r.id===t.id)!
    const context=row.sent.length?header+bodies[idx]!.filter(r=>row.sent.includes(r.id)).map(r=>r.body).join("\n"):""
    if(context.length!==row.characters || t.facts.length!==2)throw Error("Incomplete input")
    const system=contract+(context?"\n\n"+context:"")
    const digest=hash(JSON.stringify({model,system,prompt:t.prompt}))
    return {system,digest,t,arm:arms[idx]!}
  }))
for(let start=0;start<queue.length;start+=4){
  const batch=await Promise.all(queue.slice(start,start+4).map(async({system,digest,t,arm},j)=>{
    const prior=rows[start+j]
    if(prior){
      if(prior.arm!==arm||prior.id!==t.id||prior.digest!==digest||prior.model!==model)throw Error("Changed trial")
      return prior
    }
    if(!live)throw Error("Missing response")
    return {arm,id:t.id,digest,...await author(system,t.prompt,true)}
  }))
  rows.splice(start,batch.length,...batch)
  if(live)save(path("plans"),rows)
}
if(rows.length!==queue.length)throw Error("Schedule mismatch")
const blind=shuffle(rows).map(({id,draft},i)=>{
  const {prompt,facts}=tasks.find(t=>t.id===id)!
  return {number:i+1,id,prompt,facts,draft}
})
if(live)save(path("blind"),blind)
else if(!Bun.deepEquals(blind,await Bun.file(path("blind")).json()))throw Error("Blind packet changed")
console.log(rows.length,"attempts,",rows.filter(r=>r.failure).length,"failed")
