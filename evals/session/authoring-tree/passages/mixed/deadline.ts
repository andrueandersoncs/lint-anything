// Reconstruct the recorded deadline failure without paying for new samples.
// Delay a single request at a time. No provider timings are inferred from replay.
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"
import { hash } from "../../../../../session/rules.ts"
import type { TraceEvent } from "../../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../../src/model-trace.ts"
import { file, type Case } from "./paired.ts"

const dir="detector/recovery/precision/validation/"
const read=(key:string)=>Bun.file(file(key)).json()
const original=(await read(dir+"latency")).pairs.find((p:{id:string})=>p.id==="spruce")
const repeats=(await read(dir+"interrupted")).pairs.filter((p:{id:string})=>p.id===original.id)
const task:Case=(await read("../offers")).find((c:Case)=>c.id===original.id)
const prompt="<response-annotations>"+JSON.stringify(task.annotations)+"</response-annotations>\n## My request:\n"+task.request
if(hash(prompt)!==original.digest || !original.after.timeout || repeats.length!==3) throw Error("Changed fixture")
const ledger={...await read("scores"), ...await read("../invitation-scores")}
const session_id="deadline-"+task.id
async function run(delay?:string) {
  const batches=new Map<string,number>()
  let failure:unknown
  const p=await project("codex",undefined,async(state,questions)=>{
    const key=hash(JSON.stringify({model,url,evidence:state,questions}))
    const answer=ledger[key]
    if(!answer?.tokens || batches.has(key)) {
      failure=Error("Missing or repeated batch "+key)
      return questions.map(()=>undefined)
    }
    batches.set(key,answer.tokens)
    if(key===delay) await Bun.sleep(6100)
    return answer.scores
  })
  try {
    for(const id of ["field","recovery","turn"]) {
      const path=".lint-anything/learning/"+id+".md"
      await Bun.write(p.path(path),Bun.file(path))
    }
    const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
      'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    const reply=await p.run([process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/prompt.js","codex"],
      {session_id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
    if(failure) throw failure
    const [event]:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    if(!event || event.skipped || event.blocked || !reply.includes("Session practices:")) throw Error("Invalid handoff")
    const steps=event.steps.filter(s=>s.kind==="model") as unknown as ModelTrace[]
    const interrupted=steps.filter(s=>s.status==="interrupted")
    const tokens=[...batches.values()].reduce((n,k)=>n+k,0)
    console.log({requests:batches.size,tokens,ms:event.ms,interrupted:interrupted.map(s=>s.source),
      unavailable:event.steps.filter(s=>s.kind==="unavailable").map(s=>s.phase)})
    if(batches.size!==original.after.requests || event.questions!==original.after.questions ||
       !repeats.every((r:any)=>r.after.tokens===tokens && r.digest===original.digest)) throw Error("Changed comparison")
    if(delay) {
      if(!event.incomplete || interrupted.length!==1 || !event.steps.some(s=>s.kind==="unavailable" && s.phase==="artifact") ||
        interrupted[0]?.source!=="feedback" || event.ms<4900 || event.ms>12000) throw Error("Incorrect deadline handling")
    } else if(event.incomplete || interrupted.length) throw Error("Control failed")
    return [...batches].filter(([,n])=>tokens-n===original.after.tokens)
  } finally {await p.close()}
}
const candidates=await run()
console.log("Batches consistent with missing usage",candidates)
if(candidates.length!==1) throw Error("No unique single-batch explanation")
await run(candidates[0]![0])
