// Exercise the six generated Codex commands with this project's session rules.
// Synthetic hook payloads only. This does not drive the desktop UI.
import { beforeCommands } from "../../../../evaluation/baseline.ts"
import { unlink } from "node:fs/promises"
import { project, pkg } from "../../../../../hosts-project.ts"
import { file, type Case } from "../../paired.ts"
import { hash, serialize } from "../../../../../../../session/rules.ts"
import { registrations, run } from "../../../../../../../timeline/hook-settings.ts"
import { model,url } from "../../../../../incremental-plan.ts"
import { here, live, recorded } from "../../../../decision.ts"
import { ids } from "./precision/targets.ts"

const narrow = Bun.argv[3]==="narrow"
const precision = narrow || Bun.argv[3] === "precision"
const methods: {id:string, method:[string,string]}[] = precision
  ? await Bun.file(import.meta.dir+"/precision/methods.json").json() : []
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const old = "passages/mixed/detector/recovery/"+(precision?"precision/":"")+"desktop-scores"
const archive=await Bun.file(here(old+".json")).json()
const ask=await recorded("../guides/desktop-scores")
const failures:string[]=[]
let error: unknown
const p = await project("codex",undefined,async(evidence,questions)=>{
  try {
    const key=hash(JSON.stringify({model,url,evidence,questions}))
    return archive[key]?.scores ?? await ask(evidence,questions)
  }
  catch(e) {error=e;return questions.map(()=>undefined)}
})
try {
  await p.setup()
  const config = await Bun.file(p.path(".codex/hooks.json")).json()
  // This fixture installs the consumer archive. The development checkout
  // runs its own source entry point and may not have host settings at all.
  const expectedHooks = Object.fromEntries(registrations("codex").map(([name,script,timeout]) =>
    [name,[{hooks:[{type:"command",command:run("codex",script),timeout}]}]]))
  if (!Bun.deepEquals(config,{hooks:expectedHooks})) throw Error("Different installed commands")
  await unlink(p.path(".lint-anything/session/ready.md"))
  for (const rule of await beforeCommands()) {
    const path = ".lint-anything/session/"+rule.id+".md"
    await Bun.write(p.path(path),serialize(rule))
  }
  await Bun.write(p.path(".lint-anything/learning/field.md"),Bun.file(".lint-anything/learning/field.md"))
  await Bun.write(p.path(".lint-anything/learning/recovery.md"),Bun.file(import.meta.dir+(precision?"/precision/recovery.md":"/candidate.md")))
  if (precision) await Bun.write(p.path(".lint-anything/learning/turn.md"),Bun.file(import.meta.dir+"/precision/"+(narrow?"narrow":"combined")+".md"))
  const trace = (code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const seen = new Set<string>()
  for(const [i,id] of ["confirm-8-1","confirm-11-5","confirm-5-10",...(precision?ids:[])].entries()) {
    const cases:Case[] = await Bun.file(file((id.startsWith("recheck-")?"detector/recovery/recheck/":"direct/confirmation/")+"panel-"+id.split("-")[1])).json()
    const task = cases.find(t=>t.id===id)!
    let session_id = "desktop-"+id
    const invoke = async (name:string,data:object={})=>{
      const {command,timeout} = config.hooks[name][0].hooks[0]
      const t = performance.now()
      const response = await p.run(["/bin/sh","-c",command],{hook_event_name:name,session_id,turn_id:"first",...data})
      if (error) throw error
      if (performance.now()-t>timeout*1000 || response && JSON.parse(response).decision==="block") throw Error(name+" timed out or blocked")
      seen.add(name)
      return response
    }
    await invoke("SessionStart")
    const prompt = "<response-annotations>"+JSON.stringify(task.annotations)+"</response-annotations>\n## My request:\n"+task.request
    const response=await invoke("UserPromptSubmit",{prompt})
    const tool = {tool_use_id:"pwd", tool_name:"Bash",tool_input:{command:"pwd"}}
    await invoke("PreToolUse",tool)
    await invoke("PostToolUse",{...tool,tool_response:{exit_code:0,stdout:"checkout"}})
    if (i===2) await invoke("Interrupt")
    else await invoke("Stop",{last_assistant_message:"I checked the current directory."})
    const events = JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    console.log(id,response.includes("Session practices:"),events.map((e:any)=>[e.kind,e.offers,e.skipped,e.incomplete]))
    const expected = ["start","prompt","request","result",i===2 ? "cancel" : "stop"]
    if (!Bun.deepEquals(events.map((e:any)=>e.kind),expected)) throw Error("Incomplete trace "+id)
    if (response.includes("Session practices:")!==task.eligible || response.includes("Session learning:") || response.includes("Session token ") ||
      events.some((e:any)=>e.incomplete || e.modelErrors?.length || e.skipped || e.blocked) ||
      !events.some((e:any)=>e.kind==="prompt" && e.offers===Number(task.eligible))) failures.push("Incorrect hook behavior "+id)
    if (task.eligible) {
      const existing = p.path(".lint-anything/session/existing.md")
      const extra = methods.find(m=>m.id===id)
      if (i>2 && !extra) throw Error("Missing equivalent "+id)
      const principle = extra ? extra.method[0] : i===0 ? "When making any chart, export the underlying table to a CSV beside it for checking."
        : "When reviewing notes, put corrections under a Changes heading and leave the original text untouched."
      await Bun.write(existing,`---
match: "${extra ? extra.method[1] : i===0 ? "The assistant is making a chart." : "The assistant is reviewing notes."}"
criteria:
  true: "Required evidence missing"
  false: "Required evidence supplied"
---
${principle}
`)
      session_id += "-duplicate"
      const repeated = await invoke("UserPromptSubmit",{prompt})
      const [duplicate] = JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
      if (!duplicate || duplicate.skipped || duplicate.kind!=="prompt" || duplicate.incomplete || duplicate.modelErrors?.length || duplicate.offers || /Session practices:|Session learning:|Session token /.test(repeated))
        failures.push("Duplicate or missing check "+id)
      await unlink(existing)
    }
  }
  if(failures.length) throw Error(failures.join(", "))
  if(seen.size!==6) throw Error("Incomplete command coverage")
} finally {await p.close()}
