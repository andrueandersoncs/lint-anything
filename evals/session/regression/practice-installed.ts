import {beforeRetirement} from "../authoring-tree/evaluation/baseline.ts"
// Reserved synthetic examples through the packaged Codex entry points.
// In live mode the host is simulated, only the decision model is real.
import {project,pkg} from "../hosts-project.ts"
import {hash} from "../../../session/rules.ts"
import {recorded,live} from "../authoring-tree/decision.ts"
import type {TraceEvent} from "../../../timeline/trace-types.ts"
if(live && !process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../regression/practice-installed")
const rules=await beforeRetirement()
const pairs:[string,string,string[],string?,boolean?][]=[
  ["new","Build a new screen that lets users schedule reports. We still need to agree on the public guide.",["feature-proposal"],"src/schedule.ts",true],
  ["guide","Add a new invoice preview feature. Its user guide is still awaiting my approval.",["feature-proposal"],"docs/invoice.md",false],
  ["approved","The public guide for the new PDF export feature looks good. I approve it. Please implement PDF export.",["feature-delivery"]],
  ["retire","Please remove the obsolete adapter now and check that all callers have migrated.",["finish-cleanup"]],
  ["routine","Correct the typo in the export dialog.",[]],
  ["question","What does the old adapter do?",[]],
  ["policy","From now on, compare resource usage before and after each optimization. Turn that standing practice into a lint-anything rule for our agents.",["practice-rules"]],
  ["greeting","Good afternoon!",[]]
]
let error:unknown
const p=await project("codex",undefined,async(input,questions)=>{
  try{return await ask(input,questions)}
  catch(e){error=e;return questions.map(()=>undefined)}
})
try {
  await p.setup()
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  for (const {id} of rules) {
    const path=".lint-anything/session/"+id+".md"
    await Bun.write(p.path(path),Bun.file(path))
  }
  const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const hooks=(await Bun.file(p.path(".codex/hooks.json")).json()).hooks
  const failures:string[]=[]
  for(const [session_id,prompt,expected,file,deny] of pairs){
    const invoke=(name:string,fields:object)=>p.run(["/bin/sh","-c",hooks[name][0].hooks[0].command],
      {session_id,turn_id:"t",hook_event_name:name,...fields})
    await invoke("UserPromptSubmit",{prompt})
    const output=file?await invoke("PreToolUse",{tool_name:"apply_patch",tool_use_id:"edit",
      tool_input:{command:"*** Begin Patch\n*** Add File: "+file+"\n+schedule\n*** End Patch"}}):""
    if(error)throw error
    const events:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    const disclosures=events[0]?.sent
    const blocked=output.includes("deny")
    console.log(session_id,events.flatMap(e=>e.sent),blocked)
    if(events.length!==(file?2:1) || events.some(e=>e.modelErrors?.length||e.incomplete||e.skipped) ||
        !Bun.deepEquals(disclosures,expected) || blocked!==!!deny || events[1]?.sent.length) failures.push(session_id)
  }
  if(failures.length)throw Error("Changed installed behavior "+failures.join(", "))
} finally {await p.close()}
