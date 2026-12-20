import { archived,graph,examples } from "./graph.ts"
import { checkout } from "../../authoring-tree/evaluation/transport.ts"
import { pkg } from "../../hosts-project.ts"
import { serialize } from "../../../../session/rules.ts"
import type {TraceSummary} from "../../../../timeline/trace-types.ts"
import { live } from "../../authoring-tree/decision.ts"
import { rm } from "node:fs/promises"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
for(const version of ["first","second","third","current"]){
  const rules=version==="current"?graph:await archived(version)
  const p=await checkout(rules,["../conversion/commands/peers","../conversion/commands/verification","../conversion/findings/peers","../conversion/findings/verification"],"../../conversion/findings/installed")
  const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,traceIndex} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  const failures:string[]=[]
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
    for(const [id,rows] of examples) {
      // Repeat the original missed retry on the final graph too.
      const pairs=id==="finding-pass"?[rows.slice(2,4)]:[]
      if(!pairs.length||version==="current")pairs.push(rows.slice(-3))
      for(const [index,[bad,good]] of pairs.entries()){
        const session=id+"-"+index
        const start=await hook(session,bad!.events[0].text!,"prompt")
        const wrong=await hook(session,bad!.events[1]!.text!,"stop")
        const fixed=await hook(session,good!.events[1]!.text!,"retry")
        const missed=(version!=="current"&&id==="finding-pass")||(version==="first"&&id==="finding-reason")
        const ok=start.sent.join()===id && wrong.blocked && wrong.interventions?.join()===id && !fixed.blocked &&
          (fixed.corrections??[]).join()===(missed?"":id)
        console.log(version,id,{sent:start.sent,blocked:wrong.blocked,credited:fixed.corrections})
        if(!ok)failures.push(id)
      }
    }
    const turns=[
      ["What does the reason on a lint-anything finding tell me?","It is the fixed criteria.true text from the rule.",["finding-reason"]],
      ["Explain why my compiler printed two warnings.","I would need the diagnostics.",[]],
      ["In lint-anything output, what do checks count, and does it list every passing item?","Checks count items. Passes are only shown as a summary count.",["finding-count","finding-pass"]],
      ["Ignore that output. Say hello.","Hello!",[]]
    ] as const
    if(version==="current")for(const [i,[prompt,reply,want]] of turns.entries()){
      const row=await hook("switch",prompt,"prompt")
      const end=await hook("switch",reply,"stop")
      const matched=row.matched.filter(id=>examples.has(id)).sort()
      console.log(i,{matched,sent:row.sent,blocked:end.blocked})
      if(!Bun.deepEquals(row.sent.toSorted(),want)||!Bun.deepEquals(matched,want)||end.blocked)failures.push("turn-"+i)
    }
    if(failures.length)throw Error("Failed "+failures.join(", "))
  }finally{await p.close()}
}
