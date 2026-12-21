import {pkg} from "../../hosts-project.ts"
import {checkout} from "../evaluation/transport.ts"
import {baseline} from "../evaluation/baseline.ts"
import {Suite,type Trace} from "../../../../session/learning-store.ts"
import {verifyFresh} from "../../../../session/replay.ts"
import {Schema} from "effect"
import fresh from "./fresh.json"
import {controls as first} from "./cases.ts"
import {controls as second} from "./confirmation.ts"
import {controls as third} from "./operations.ts"

// Run the current packaged authoring rules. Only unchanged inputs can
// reuse prior scores after an edit to a packaged rule.
if (Bun.argv[2]==="live" && !process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const rules=await baseline(true)
const p=await checkout(rules, ["skill-use/installed","evaluation/peer-adapter"], "practice-adapter")
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  const run=(name:string,body:object)=>p.run([process.execPath,"--no-env-file",
    pkg+"/skills/lint-anything/scripts/"+name+".js","codex"],body)
  const traces:{id?:string;trace:Trace}[]=[...first,...second,...third].map(text=>({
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
  const heldOut=Schema.decodeUnknownSync(Suite)(fresh.map(row=>row.trace))
  verifyFresh(new Map([["saved",traces.map(t=>t.trace)]]),heldOut)
  for (const [i,trace] of heldOut.entries()) traces.push({id:fresh[i]!.id,trace})
  let failures=0
  for(const [i,{id,trace}] of traces.entries()){
    const session_id="use-"+i
    const {events,expect}=trace
    const data=JSON.parse(await run("prompt",{session_id,hook_event_name:"UserPromptSubmit",prompt:events[0].text})||"{}")
    const context:string=data.hookSpecificOutput?.additionalContext??""
    const sent=rules.filter(r=>r.body&&context.includes(r.body)).map(r=>r.id)
    const [prompt,reply]=events
    const stop=reply?JSON.parse(await run("stop",{session_id,hook_event_name:"Stop",
      last_assistant_message:reply.text})||"{}"):{}
    const block=stop.decision==="block"
    const expected=expect.at(-1)
    if(!prompt || (expected==="inapplicable"?!!context:!id||!sent.includes(id)) ||
      (block!==(expected==="violation")) || (block&&!stop.reason.includes(rules.find(r=>r.id===id)!.body)) ||
      sent.some(name=>id?.startsWith("rule-")?name!==id:!name.startsWith("history-"))){
      console.log("Miss",i,id,expected,sent,block,context.length)
      failures++
    }
  }
  console.log({cases:traces.length,failures})
  if(failures)process.exitCode=1
}finally {await p.close()}
