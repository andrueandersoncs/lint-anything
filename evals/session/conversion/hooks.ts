import type {Rule} from "../../../session/types.ts"
import { checkout } from "../authoring-tree/evaluation/transport.ts"
import { pkg } from "../hosts-project.ts"
import { serialize } from "../../../session/rules.ts"
import type {TraceSummary} from "../../../timeline/trace-types.ts"
import { live } from "../authoring-tree/decision.ts"
import { rm } from "node:fs/promises"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
type Send = (session:string,text:string,type:"prompt"|"stop"|"retry")=>Promise<TraceSummary>
export async function exercise(rules:Rule[],folder:string,run:(send:Send)=>Promise<void>, extra:string[]=[]){
  const p=await checkout(rules,["../conversion/commands/peers","../conversion/commands/verification","../conversion/findings/peers","../conversion/findings/verification",...extra], "../../conversion/"+folder+"/installed")
  const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,traceIndex} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.setup()
    for(const path of [".agents/skills",".codex/skills",pkg+"/skills/lint-anything/SKILL.md",pkg+"/skills/lint-anything/references",pkg+"/skills/lint-anything/examples"])
      await rm(p.path(path),{recursive:true,force:true})
    if(await Bun.file(p.path("AGENTS.md")).exists())throw Error("Unexpected guide")
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    for(const r of rules)await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
    async function hook(session:string,text:string,type:"prompt"|"stop"|"retry") {
      const prompt=type==="prompt"
      await p.run([process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/"+(prompt?"prompt":"stop")+".js","codex"],
        {session_id:session,...prompt?{hook_event_name:"UserPromptSubmit",prompt:text}:
          {hook_event_name:"Stop",last_assistant_message:text,stop_hook_active:type==="retry"}})
      const row:TraceSummary=JSON.parse(await trace('console.log(JSON.stringify(traceIndex().events.at(-1)))'))
      if(row.incomplete||row.skipped||row.modelErrors?.length||row.kind!==(prompt?"prompt":"stop"))throw Error("Broken trace "+session)
      return row
    }
    await run(hook)
  }finally{await p.close()}
}
