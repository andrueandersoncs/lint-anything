// Reconstruct the recorded deadline failure without paying for new samples.
// Delay a single request at a time. No provider timings are inferred from replay.
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"
import { hash } from "../../../../../session/rules.ts"
import type { TraceEvent } from "../../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../../src/model-trace.ts"
import { file, type Case } from "./paired.ts"
import { beforeDiscovery, reference } from "../reference.ts"

const dir="detector/recovery/precision/validation/"
const read=(key:string)=>Bun.file(file(key)).json()
const original=(await read(dir+"latency")).pairs.find((p:{id:string})=>p.id==="spruce")
const repeats=(await read(dir+"interrupted")).pairs.filter((p:{id:string})=>p.id===original.id)
const task:Case=(await read("../offers")).find((c:Case)=>c.id===original.id)
const prompt="<response-annotations>"+JSON.stringify(task.annotations)+"</response-annotations>\n## My request:\n"+task.request
if(hash(prompt)!==original.digest || !original.after.timeout || repeats.length!==3) throw Error("Changed fixture")
const ledger={...await read("scores"), ...await read("../invitation-scores")}
const session_id="deadline-"+task.id
const archived=await reference(beforeDiscovery)
// The current hook also asks "Same session convention?" for the ready rule.
// Pin that exact request separately from the six in the historical comparison.
const convention="07e3f790811933af"
// The historical package still uses the session deadline, but predates
// the extra question. Choose the expected protocol before seeing any score.
const installed = Bun.argv[2] === "historical" ? "historical" : "current"
async function run(version:"archived"|"historical"|"current", delay?:string) {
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
    const script=pkg+"/dist/scripts/"+(version==="archived" ? "reference.js" : "prompt.js")
    if(version==="archived") await Bun.write(p.path(script),archived)
    const reply=await p.run([process.execPath,"--no-env-file",script,"codex"],
      {session_id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
    if(failure) throw failure
    const [event]:TraceEvent[]=JSON.parse(await trace('console.log(JSON.stringify(readTraces("'+hash("codex:"+session_id)+'")))'))
    if(!event || event.skipped || event.blocked || !reply.includes("Session practices:")) throw Error("Invalid handoff")
    const steps=event.steps.filter(s=>s.kind==="model") as unknown as ModelTrace[]
    const interrupted=steps.filter(s=>s.status==="interrupted")
    const tokens=[...batches.values()].reduce((n,k)=>n+k,0)
    console.log({version,requests:batches.size,tokens,ms:event.ms,interrupted:interrupted.map(s=>s.source),
      unavailable:event.steps.filter(s=>s.kind==="unavailable").map(s=>s.phase)})
    const extra=version==="current" ? 1 : 0
    if(batches.size!==original.after.requests+extra || event.questions!==original.after.questions+extra ||
       (version==="current" && batches.get(convention)!==243) ||
       !repeats.every((r:any)=>r.after.tokens+extra*243===tokens && r.digest===original.digest)) throw Error("Changed comparison")
    if(delay) {
      if(!event.incomplete || interrupted.length!==1 || !event.steps.some(s=>s.kind==="unavailable" && s.phase==="artifact") ||
        interrupted[0]?.source!==(version==="archived"?"feedback":"session") || event.ms<4900 || event.ms>12000) throw Error("Incorrect deadline handling")
    } else if(event.incomplete || interrupted.length) throw Error("Control failed")
    return batches
  } finally {await p.close()}
}
const baseline=await run("archived")
const total=[...baseline.values()].reduce((n,k)=>n+k,0)
const candidates=[...baseline].filter(([,n])=>total-n===original.after.tokens)
console.log("Batches consistent with missing usage",candidates)
if(candidates.length!==1) throw Error("No unique single-batch explanation")
for(const batches of [await run("archived",candidates[0]![0]),await run(installed),await run(installed,candidates[0]![0])])
  for(const [key,n] of baseline) if(batches.get(key)!==n) throw Error("Changed original batch "+key)
