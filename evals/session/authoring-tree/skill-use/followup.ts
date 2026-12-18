import { loadRules } from "../../../../session/rules.ts"
import { here,live,provider,save } from "../decision.ts"
import { compare,shuffle } from "../continuity/compare.ts"
import { tasks,controls } from "./confirmation.ts"

const contract = "Explain the concrete steps you would take and why, specific to the request. Do not run tools. Give a short plan up to 160 words. Respond with only a JSON object with one string property called plan. Do not name or describe the source of your guidance."
const path = "skill-use/followup"
const rows=await compare(path,tasks,contract,await Bun.file(here("skill-use/baseline.md")).text(),
  data=>typeof data?.plan === "string" ? data.plan.trim() : "")
const blind=shuffle(rows).map(({task,draft},i)=>({number:i+1,task,answer:draft}))
const file=here(path+"/blind.json")
if(live) save(file,blind)
else if(!Bun.deepEquals(blind,await Bun.file(file).json()))throw Error("Changed blind responses")
const rules=await loadRules(), route=await provider(path+"/routing")
for(const prompt of controls){
  const [step]=await route(rules,[{kind:"prompt",text:prompt}])
  if (step!.sent.length) console.log("Control",prompt,step!.sent)
}
for(const r of rows.filter(r=>r.arm==="tree"))console.log(r.task,r.sent)
