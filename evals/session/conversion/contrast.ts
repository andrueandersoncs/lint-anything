import {inOriginal} from "./sources.ts"
// Frozen prompts from guides/migration/remaining and the progressive
// disclosure studies, plus new combinations. Never fed to the optimizer.
import { items } from "./inventory.ts"
import { provider, live, recorded, save } from "../authoring-tree/decision.ts"
import { convert } from "../../../session/conversion.ts"
import { parseRule } from "../../../session/rules.ts"
import verified from "./verified.json"
import { guide, skill } from "./cases.ts"

const cases:[string,string,string[]][]=[
  ["install","Give the command to install this repository's dependencies.",["install"]],
  ["combo","Give commands to install the project dependencies and then run its format script.",["install"]],
  ["run","Run the existing package script called format. What is the command?",[]],
  ["build","Give the command to bundle ./src/index.ts for distribution.",[]],
  ["dashboard","I decline. Leave the history alone. Where can I see lint-anything's project impact dashboard?",["dashboard"]],
  ["picker","Add a language picker to the listening history dashboard. Keep the recording collection intact.",[]],
  ["directions","In the lint-anything dashboard, where can I see which rule intervened in today's session? I only need directions.",[]],
  ["both","Give two commands. Install the repository dependencies first, then launch the lint-anything dashboard.",["dashboard","install"]],
  ["quiet","Good afternoon.",[]]
]
const practices = [[guide,35],[skill,20]].map(([file,line])=>({
  source:items.find(i=>"file" in i.source && i.source.file===file && i.source.line===line)!.source
}))
const initial=await inOriginal(async()=>convert({action:"draft",practices,consent:true},await recorded("../conversion/extraction")))
if (!("candidates" in initial) || !initial.candidates || !initial.rules.length) throw Error("Missing drafts")
const [install,dashboard]=initial.candidates.map(c=>c.id!)
const run = await provider("../conversion/contrast-scores")
const refined = verified.filter(r=>r.id==="dashboard-command" || r.id==="install-dependencies")
for (const rule of refined) {
  for (const id of parseRule(rule.id,rule.markdown).parents??[]) {
    const parent = verified.find(r=>r.id===id)
    if(!parent) throw Error("Missing parent")
    if(!refined.includes(parent)) refined.push(parent)
  }
}
const comparison=[]
for (const [name,text,expected] of cases) {
  for(const [arm,set] of [["extract",initial.rules],["refine",refined]] as const){
    const graph=set.map(r=>parseRule(r.id,r.markdown)).sort((a,b)=>a.id<b.id?-1:1)
    const [result]=await run(graph,[{kind:"prompt",text}])
    const sent=result!.sent.map(id=>id===install||id==="install-dependencies"?"install":
      id===dashboard||id==="dashboard-command"?"dashboard":id).sort()
    const uncertain=result!.decisions.filter(d=>d.applicable===undefined).length
    const ok=Bun.deepEquals(sent,expected)&&!uncertain
    comparison.push({name,arm,expected,sent,uncertain,ok})
    if (!ok) console.log(comparison.at(-1))
  }
}
const report=Bun.file(import.meta.dir+"/contrast.json")
if (live && !await report.exists()) save(report.name!,comparison)
if (!Bun.deepEquals(comparison,await Bun.file(report.name!).json())) throw Error("Review changed outcomes individually")
for(const arm of ["extract","refine"]) console.log(arm,comparison.filter(c=>c.arm===arm && c.ok).length,"/",cases.length)
