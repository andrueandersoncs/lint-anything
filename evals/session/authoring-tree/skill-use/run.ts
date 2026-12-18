import {loadRules} from "../../../../session/rules.ts"
import {here,live,provider,save} from "../decision.ts"
import {compare,shuffle} from "../continuity/compare.ts"
import {tasks,controls} from "./cases.ts"

const contract = "Explain the concrete steps you would take and why, specific to the request. Do not run tools. Give a short plan up to 160 words. Respond with only a JSON object with one string property called plan. Do not name or describe the source of your guidance."
const baseline=await Bun.file(here("skill-use/baseline.md")).text()
const rows=await compare("skill-use",tasks,contract,baseline,
  data=>typeof data?.plan === "string" ? data.plan.trim() : "")
const blind=shuffle(rows).map(({task,draft},i)=>({number:i+1,task,answer:draft}))
const file=here("skill-use/blind.json")
if(live) save(file,blind)
else if(!Bun.deepEquals(blind,await Bun.file(file).json()))throw Error("Blind inputs changed")
const rules=await loadRules(), route=await provider("skill-use/routing")
const sent=[]
for(const prompt of controls){
  const [step]=await route(rules,[{kind:"prompt",text:prompt}])
  sent.push(step!.sent)
}
console.log("Extra guidance on controls",sent.filter(x=>x.length))
console.log("Routing",rows.filter(r=>r.arm==="tree").map(r=>[r.task,r.sent]))
