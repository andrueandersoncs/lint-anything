import {pkg,project} from "../../hosts-project.ts"
import {recorded} from "../decision.ts"
import {loadRules} from "../../../../session/rules.ts"
import type {Trace} from "../../../../session/learning-store.ts"
import {controls} from "./confirmation.ts"

const rules=await loadRules(), ask=await recorded("skill-use/installed")
const p=await project("codex",undefined,ask)
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  const run=(name:string,body:object)=>p.run([process.execPath,"--no-env-file",
    pkg+"/skills/lint-anything/scripts/"+name+".js","codex"],body)
  const traces:{id?:string;trace:Trace}[]=controls.map(text=>({
    trace:{events:[{kind:"prompt",text}],expect:["inapplicable"]}
  }))
  for(const r of rules) {
    const install=async (path:string)=>{
      const text=await Bun.file(p.path(pkg+"/"+path)).text()
      if(text!==await Bun.file(path).text())throw Error("Stale package "+path)
      await Bun.write(p.path(path),text)
      return text
    }
    await install(".lint-anything/session/"+r.id+".md")
    if(r.criteria) {
      const examples=JSON.parse(await install(".lint-anything/examples/session/"+r.id+".json"))
      for (const trace of examples)traces.push({id:r.id,trace})
    }
  }
  let failures=0
  for(const [i,{id,trace}] of traces.entries()){
    const session_id="use-"+i
    const {events,expect}=trace
    const data=JSON.parse(await run("prompt",{session_id,hook_event_name:"UserPromptSubmit",prompt:events[0].text})||"{}")
    const context:string=data.hookSpecificOutput?.additionalContext??""
    const sent=rules.filter(r=>r.body&&context.includes(r.body)).map(r=>r.id)
    const [first,second]=events
    const stop=second?JSON.parse(await run("stop",{session_id,hook_event_name:"Stop",
      last_assistant_message:second.text})||"{}"):{}
    const block=stop.decision==="block"
    const expected=expect.at(-1)
    if(!first || (expected==="inapplicable"?!!context:!id||!sent.includes(id)) ||
      (block!==(expected==="violation")) || (block&&!stop.reason.includes(rules.find(r=>r.id===id)!.body)) ||
      sent.some(name=>id?.startsWith("rule-")?name!==id:!name.startsWith("history-"))){
      console.log("Miss",i,id,expected,sent,block,context.length)
      failures++
    }
  }
  console.log({cases:traces.length,failures})
  if(failures)process.exitCode=1
}finally {await p.close()}
