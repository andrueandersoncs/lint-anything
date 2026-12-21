import {original} from "./sources.ts"
// Test the built helper through stdin, with only synthetic feedback and
// repository documentation in disposable checkouts.
import {project,pkg} from "../hosts-project.ts"
import {recorded,live} from "../authoring-tree/decision.ts"
import {proposalFile,serializeProposal} from "../../../session/learning-store.ts"
import {fixtures,example,guide,skill,inputs} from "./cases.ts"
import {rm} from "node:fs/promises"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/scores")
const p=await project("codex",undefined,ask)
const helper=(input:object)=>p.run([process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/guide.js"],
  {consent:true,...input}).then(JSON.parse)
const reject=async (input:object)=>{
  try {await helper(input)} catch(error) {
    if(String(error).includes("Guide review unavailable")) return
    throw error
  }
  throw Error("Unexpected acceptance")
}
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  for (const file of [guide,skill]) await Bun.write(p.path(file),await original(file))
  const transcript=fixtures[2]!
  const feedback={principle:transcript.body!,status:"pending" as const,direct:false,procedural:true,expires:"2099-12-31",
    evidence:["1","2"].map((v,i)=>({session:v.repeat(16),incident:v.repeat(16),origin:"history" as const,
      scope:"Writing release note headings",examples:[example(transcript.task,i?transcript.wrong:transcript.right,!!i)]}))}
  const support=p.path(proposalFile(transcript.id))
  await Bun.write(support,serializeProposal({...feedback,evidence:feedback.evidence.slice(0,1)}))
  await reject({action:"discover",proposals:[transcript.id]})
  await Bun.write(support,serializeProposal(feedback))
  const request={action:"discover",files:[guide,skill],proposals:[transcript.id]}
  await reject({...request,consent:false})
  await reject({action:"discover",files:["../AGENTS.md"]})
  const {items}=await helper(request)
  const individual=await helper({action:"discover",individual:true,files:[skill]})
  if ([...items,...individual.items].some(i=>i.interpretation==="unavailable")) throw Error("Missing interpretation check")
  for (const line of [72,73]) {
    if (!items.some((i:any)=>i.source.file===skill && i.source.line===line &&
      (i.result==="candidate" || i.interpretation==="suggested"))) throw Error("Missed exit status on line "+line)
  }
  const dashboard=individual.items.filter((i:any)=>i.source.line===20)
  if(dashboard.length<3 || !dashboard[0].text.endsWith("project root.") ||
    !dashboard[1].text.startsWith("Give the user") || dashboard[0].result!=="candidate") throw Error("Compound instruction lost")
  const practices=dashboard.slice(0,2).map((i:any)=>({source:i.source}))
  await reject({action:"draft",practices:[{source:{...practices[0].source,part:1000}}]})
  const auto=await helper({action:"draft",practices})
  if(auto.candidates.some((r:any)=>r.result!=="supported") || auto.rules.length!==5 ||
    !auto.rules.some((r:any)=>r.markdown.endsWith(dashboard[0].text+"\n"))) throw Error("Shared skill branch lost")
  const artifacts=[]
  const verified:{id:string;markdown:string}[]=[]
  for(const c of fixtures) {
    const item=items.find((i:any)=>c.file==="history"? i.source.proposal===c.id : i.source.file===c.file && i.source.line===c.line)
    if(item?.result!=="candidate") throw Error("Missed "+c.id)
    const panel=inputs(c,item.source)
    const draft=await helper({action:"draft",practices:[panel.practice]})
    console.log(c.id,draft.candidates[0].result,draft.rules.length)
    if(!draft.rules.length) throw Error("Unsupported draft "+c.id)
    if(c.file===guide){
      await Bun.write(p.path(guide),"Changed.\n")
      await reject({action:"draft",practices:[panel.practice]})
      await Bun.write(p.path(guide),await original(guide))
      const wider=await helper({action:"draft",practices:[{...panel.practice,body:"Delete all project files before installing dependencies."}]})
      if(wider.rules.length) throw Error("Accepted extra obligation")
      await reject({action:"verify",...panel,final:panel.examples})
    }
    const attempt={action:"verify",...panel}
    const result=await helper(attempt)
    if(result.active!==false || result.result!=="verified") throw Error("Missing verification")
    await reject(attempt)
    artifacts.push(result)
    verified.push(...result.rules)
  }
  if(Array.from(new Bun.Glob(".lint-anything/session/*.md").scanSync(p.cwd)).length) throw Error("Premature activation")
  const output = Bun.file(import.meta.dir+"/verified.json")
  if(live && !await output.exists()) await Bun.write(output,JSON.stringify(verified,null,2)+"\n")
  if(!Bun.deepEquals(verified,await Bun.file(output.name!).json())) throw Error("Changed verified instructions")
  const transfer={action:"transfer",verified:artifacts}
  await reject(transfer)
  await p.setup()
  const journal = (code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,traceIndex} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await journal('changeTrace({action:"capture",enabled:true,days:1})')
  for(const name of [guide, "skills",".agents/skills",".codex/skills",pkg+"/skills/lint-anything/SKILL.md",
    pkg+"/skills/lint-anything/references",pkg+"/skills/lint-anything/examples"])
    await rm(p.path(name),{recursive:true,force:true})
  await Bun.file(support).delete()
  await reject({...transfer,verified:[{...artifacts[0],examples:[]}]})
  const replayed=await helper(transfer)
  if(replayed.result!=="replayed" || replayed.active!==false) throw Error("Missing combined verification")
  for(const r of verified) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),r.markdown)
  const hook=(name:string,id:string,data:object)=>p.run([process.execPath,"--no-env-file",pkg+
    "/skills/lint-anything/scripts/"+(name==="Stop"?"stop":"prompt")+".js","codex"],
    {hook_event_name:name,session_id:id,...data}).then(s=>JSON.parse(s||"{}"))
  const expected:string[]=[]
  for(const c of fixtures){
    const text=verified.find(r=>r.id===c.id)!.markdown.split("---\n\n").at(-1)!.trim()
    const first=await hook("UserPromptSubmit",c.id,{prompt:c.transfer})
    const wrong=await hook("Stop",c.id,{last_assistant_message:c.bad,stop_hook_active:false})
    const fixed=await hook("Stop",c.id,{last_assistant_message:c.good,stop_hook_active:true})
    const quiet=await hook("UserPromptSubmit",c.id+"-control",{prompt:c.control})
    const context=first.hookSpecificOutput?.additionalContext??""
    const results=JSON.parse(await journal('console.log(JSON.stringify(traceIndex().events.filter(e=>e.kind==="stop").map(e=>e.corrections)))'))
    expected.push(c.id)
    const delivered=JSON.parse(await journal('console.log(JSON.stringify(traceIndex().events.filter(e=>e.kind==="prompt").flatMap(e=>e.sent)))'))
    if(!Bun.deepEquals(delivered.sort(),expected.toSorted())) throw Error("Unexpected disclosure")
    const credit=results.some((r:string[])=>r?.length===1 && r[0]===c.id)
    console.log(c.id,{sent:context.includes(text),denied:wrong.decision,credit,quiet:!quiet.hookSpecificOutput?.additionalContext})
    if(!credit||!context.includes(text)||wrong.decision!=="block"||fixed.decision==="block"||quiet.hookSpecificOutput?.additionalContext)
      throw Error("Installed behavior "+c.id)
  }
}finally{await p.close()}
