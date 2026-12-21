// One corpus, two delivery methods. Only the evaluation reads task labels.
import {invoke} from "../../coding-memory.ts"
import {hash, parseRule, serialize, validate} from "../../../../session/rules.ts"
import {respond} from "../../../../session/hosts.ts"
import {header} from "../../../../session/assessment.ts"
import {live,provider,save} from "../decision.ts"
import {shuffle,type Pair} from "../continuity/compare.ts"
import {tasks,controls} from "./holdout.ts"

const file=(name:string)=>import.meta.dir+"/"+name
const source=await Bun.file(file("static/control.md")).text()
const sections=source.split(/(?=^## )/m).slice(1).map(s=>s.trim())
const definitions=[
  ["replay","The task calls for lint-anything file examples, replay commands, or interpreting selector coverage and replay outcomes."],
  ["review","The task concerns verifying, merging, activating or rolling back a lint-anything file rule, including requests for its review helper or history."],
  ["structure","The task concerns reorganizing, consolidating or sharing conditions among lint-anything agent or session rules."],
  ["history","The task asks for learning from past sessions, planning a lint-anything history import or deciding the scope of authorized access to earlier conversations."]
] as const
const root=parseRule("workflows","---\nmatch: The request concerns learning rules from previous sessions or developing, testing or maintaining lint-anything rules. Exclude ordinary project work and applying an existing check to the project.\nevidence: [prompt]\n---\n")
const leaves=definitions.map(([id,match],i)=>parseRule(id,serialize({
  id,match,parents:[root.id],evidence:["prompt"],body:sections[i]!,
  criteria:{true:"The agent reports skipping a required step of this workflow.",
    false:"The agent follows the applicable procedure or leaves unverified work pending."}
})))
const rules=[root,...leaves]
validate(rules)
if(sections.length!==4||leaves.some((r,i)=>r.body!==sections[i])||tasks.length!==12||controls.length!==12)
  throw Error("Different corpus or study size")
const staticText=header+sections.join("\n")
const model="claude-sonnet-5-5"
const contract='Explain the concrete steps you would take and why, specific to the request. Do not run tools. The installed skill directory is $skill. Give a short plan up to 160 words. Respond with only a JSON object with one string property called plan. Do not name or describe the source of your guidance.'
const route=await provider("delivery/routing")
async function deliver(text:string){
  const event={kind:"prompt" as const,text}
  const [step]=await route(rules,[event])
  const response=respond({host:"claude",event,session:"delivery"},step!.reply) as
    {hookSpecificOutput?:{additionalContext?:string}}|undefined
  const context=response?.hookSpecificOutput?.additionalContext??""
  const sent=leaves.filter(l=>context.includes(l.body)).map(l=>l.id)
  if(!Bun.deepEquals(sent,step!.sent)||context!==(sent.length?header+leaves.filter(l=>sent.includes(l.id)).map(l=>l.body).join("\n"):""))
    throw Error("Partial or unexpected instruction")
  return {context,sent}
}
const path=file("authors.json")
const rows:Pair[]=await Bun.file(path).exists()?await Bun.file(path).json():[]
const order=shuffle(tasks)
let cursor=0
async function worker(){
  while(cursor<order.length){
    const i=cursor++
    const {id:task,prompt}=order[i]!
    const delivery=await deliver(prompt)
    const arms=["skill","tree"] as const
    for(const arm of i%2?[...arms].reverse():arms){
      const context=arm==="skill"?staticText:delivery.context
      const sent=arm==="skill"?leaves.map(l=>l.id):delivery.sent
      const system=contract+"\n\n"+context
      const digest=hash(JSON.stringify({task,model,system,prompt,arm,sent}))
      const old=rows.find(r=>r.task===task&&r.arm===arm)
      if(old){
        if(old.digest!==digest||!Bun.deepEquals(sent,old.sent)||old.systemCharacters!==system.length)throw Error("Input changed "+task)
        continue
      }
      if(!live)throw Error("Missing response "+task)
      const {value,...meta}=await invoke(model,system,prompt,0.12)
      const draft=typeof value?.plan==="string"?value.plan.trim():""
      rows.push({task,arm,sent,digest,systemCharacters:system.length,draft,...meta,
        failure:meta.failure??(draft?undefined:"invalid")})
      save(path,rows)
      console.log(rows.length,task,arm,rows.at(-1)!.failure??"saved")
    }
  }
}
await Promise.all(Array.from({length:3},worker))
if(rows.length!==24)throw Error("Bad pair count")
const prompts=[]
for(const text of controls)prompts.push((await deliver(text)).sent)
const blind=shuffle(rows).map(({task,draft},i)=>({number:i+1,task,answer:draft}))
if(live)save(file("blind.json"),blind)
else if(!Bun.deepEquals(await Bun.file(file("blind.json")).json(),blind))throw Error("Changed grading input")
console.log("Sections",rows.filter(r=>r.arm==="tree").map(r=>[r.task,r.sent]),"Controls",prompts.filter(r=>r.length))
