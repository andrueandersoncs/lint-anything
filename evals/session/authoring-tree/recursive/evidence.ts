// Synthetic host reports through the installed hooks. These are fixtures for
// the observation boundary, not assertions that the helper ran in this study.
import { rm } from "node:fs/promises"
import { configs, project } from "../../hosts-project.ts"
import { skill } from "../../../../timeline/hook-settings.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, install } from "./install.ts"

const ask = await recorded("recursive/evidence-scores")
const rules = await corpus()
const results: {event:string; sent:string[]; signals:string[]; invitation:boolean}[] = []
const signals = new Set<string>()
let error: unknown
const p = await project("claude", undefined, async (state,questions)=>{
  if (state.startsWith("The following ordered events")) {
    const current = JSON.parse(state.split("\n")[1]!).at(-1)
    for (const value of current?.signals ?? []) signals.add(value)
  }
  try {return await ask(state,questions)} catch(e) {error=e; return []}
})
try {
  await p.setup()
  await rm(p.path(".lint-anything/session/ready.md"))
  await install(p.cwd)
  const { hooks } = await Bun.file(p.path(configs.claude)).json()
  async function step(id:string, event:string, name:string, fields:object) {
    signals.clear()
    const entry = hooks[name][0]
    const command = (entry.hooks ?? [entry])[0].command
    const output = await p.run(["sh","-c",command],{hook_event_name:name,session_id:"obs-"+id,...fields})
    if (error) throw error
    const text:string = JSON.parse(output || "{}").hookSpecificOutput?.additionalContext ?? ""
    const sent = rules.filter(r=>r.body && text.includes(r.body)).map(r=>r.id)
    results.push({event,sent,signals:[...signals].sort(),invitation:text.includes("Session practices:")})
  }
  const prompt=(id:string,text:string)=>step(id,id,"UserPromptSubmit",{prompt:text})
  async function result(id:string,label:string,helper:string,stdout:string,exit_code=0,orphan=false){
    const fields = {tool_name:"Bash",tool_use_id:label,tool_input:{command:"bun "+skill+"/scripts/"+helper+".js <<'JSON'\n{}\nJSON"}}
    if (!orphan) await step(id,label+" proposal","PreToolUse",fields)
    await step(id,label,"PostToolUse",{...fields,tool_response:{stdout,exit_code}})
  }
  await prompt("practice","Diagnose why the print preview freezes. In your report say whether you reproduced the problem before suggesting a fix.")
  await result("practice","extracted","review-session",'{"leads":[{"text":"PRIVATE_MARKER"}]}')
  await result("practice","recorded","review-session",".lint-anything/candidates/session/demo.md Ready for verification.")
  await prompt("past","Find recurring expectations in the previously authorized sessions. Begin with discovery.")
  await result("past","discovered","history",'{"seeds":[{}]}')
  await prompt("control","Hi")
  await result("control","failed","review-session",'{"leads":[{}]}',1)
  await result("control","empty","history",'{"seeds":[]}')
  await result("control","unlinked","history",'{"seeds":[{}]}',0,true)
} finally { await p.close() }
const file=import.meta.dir+"/evidence.json"
if (live) save(file,results)
else if (!Bun.deepEquals(results,await Bun.file(file).json())) throw Error("Hook deliveries changed")
console.table(results.map(r=>({...r,signals:r.signals.join(","),sent:r.sent.join(",")})))
