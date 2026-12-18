import { header } from "../../../../../session/assessment.ts"
import { respond } from "../../../../../session/hosts.ts"
import { hash } from "../../../../../session/rules.ts"
import { live, provider, save } from "../../decision.ts"
import { shuffle } from "../../continuity/compare.ts"
import { corpus } from "../install.ts"
import { original, model, author } from "../author.ts"
import type { Answer } from "../run.ts"
import { tasks } from "./tasks.ts"

const file = (name:string) => import.meta.dir+"/"+name+".json"
const rules = await corpus()
const leaves = rules.filter(r => r.body)
const all = header+leaves.map(r=>r.body).join("\n")
const route = await provider("full/supplement/routing","claude")
const order = shuffle(tasks)
const previous = await Bun.file(file("../expected")).json() as Record<string,{required:string[]}>
const covered = new Set([...Object.values(previous).flatMap(t=>t.required),...tasks.map(t=>t.required)])
if (tasks.length !== 11 || leaves.some(r=>!covered.has(r.id))) throw Error("Incomplete supplement")
const arms = ["original","all","tree"] as const
const contract = "Answer the actual request with a concrete plan in at most 180 words. Do not run tools. $skill denotes the installed lint-anything skill directory. You may give the exact public package name. Do not print credentials, URLs, private handles or code fences. Do not describe the source of instructions. Respond with the plan as plain text."
const answers: Answer[] = await Bun.file(file("authors")).exists() ? await Bun.file(file("authors")).json() : []
const sent: Record<string,string[]> = {}
let cursor=0
async function worker() {
  while (cursor<order.length) {
    const i=cursor++
    const {id:task,prompt}=order[i]!
    const event={kind:"prompt" as const,text:prompt}
    const [step]=await route(rules,[event])
    if (!step) throw Error("Missing step")
    const response = respond({host:"claude",event,session:"supplement"},step.reply) as
      {hookSpecificOutput?:{additionalContext?:string}}|undefined
    const tree = response?.hookSpecificOutput?.additionalContext ?? ""
    const chosen = leaves.filter(r=>step.sent.includes(r.id))
    if (tree !== (chosen.length ? header+chosen.map(r=>r.body).join("\n") : "")) throw Error("Partial delivery")
    sent[task] = chosen.map(r=>r.id)
    for (let j=0;j<arms.length;j++) {
      const arm=arms[(i+j)%arms.length]!
      const instructions={original,all,tree}[arm]
      const system=contract+"\n\n"+instructions
      const digest=hash(JSON.stringify({model,arm,system,prompt}))
      const old=answers.find(a=>a.task===task && a.arm===arm)
      if (old?.digest===digest && old.characters===instructions.length) continue
      if (old || !live) throw Error("Changed input "+task)
      answers.push({task,arm,digest,characters:instructions.length,...await author(system,prompt,true)})
      save(file("authors"),answers)
      console.log(answers.length,answers.at(-1)?.failure??"saved")
    }
  }
}
await Promise.all(Array.from({length:4},worker))
if (answers.length!==tasks.length*3) throw Error("Incomplete plans")
const blind=shuffle(answers).map(({task,draft},i)=>({number:i+1,task,answer:draft}))
for (const [name,result] of [["blind",blind],["sent",sent]] as const) {
  if (live) save(file(name),result)
  else if (!Bun.deepEquals(result,await Bun.file(file(name)).json())) throw Error("Changed "+name)
}
console.log("Verified",answers.length,"plans and",covered.size,"distinct instructions across studies")
