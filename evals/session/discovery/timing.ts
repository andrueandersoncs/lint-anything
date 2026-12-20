// Independent live requests through the installed hook. Retain all trials,
// including missing traces and interruptions. Never overwrite an observation.
import { cases } from "./cases.ts"
import { project, pkg } from "../hosts-project.ts"
import { model,url } from "../incremental-plan.ts"
import { beforeDiscovery,reference } from "../authoring-tree/passages/reference.ts"
import { hash } from "../../../session/rules.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"

const target=Bun.file(import.meta.dir+"/timing.json")
const live=Bun.argv[2]==="live"
const plan=cases.map(([name,prompt,expected],i)=>({name,expected,digest:hash(prompt),first:i%2?"prompt":"reference"}))
if(live) {
  const token=process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY
  if(!token || await target.exists()) throw Error("Missing key or already recorded")
  const p=await project("codex")
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.setup()
    const scripts=pkg+"/skills/lint-anything/scripts/"
    await Bun.write(p.path(scripts+"reference.js"),await reference(beforeDiscovery))
    Object.assign(p.env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_ENDPOINT:url,LINT_ANYTHING_API_KEY:token,
      NO_PROXY:new URL(url).hostname, HTTP_PROXY:"", HTTPS_PROXY:""})
    const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
      `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code])
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    const rows=[]
    for(const [i,task] of plan.entries()) {
      for(const arm of [task.first,task.first==="prompt"?"reference":"prompt"]) {
        const session_id=arm+"-timing-"+i
        const start=performance.now()
        const out=await p.run([process.execPath,"--no-env-file",scripts+arm+".js","codex"],
          {session_id,hook_event_name:"UserPromptSubmit",prompt:cases[i]![1]}).catch(()=>null)
        const ms=Math.round(performance.now()-start)
        const [event]:TraceEvent[]=JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${hash("codex:"+session_id)}")))`))
        const a=/Session (practices|learning):/.test(out??"")
        const b=out?.includes("Session token ")
        const observed=a ? b ? "both" : "practice" : b ? "file" : "silent"
        const incomplete=out===null || !event || !!event.incomplete || !!event.skipped || event.offers!==Number(a)+Number(b)
        rows.push({...task,arm,ms,observed,incomplete,requests:event?.requests,tokens:event?.tokens})
        await Bun.write(target,JSON.stringify(rows,null,2)+"\n")
      }
    }
  } finally {await p.close()}
}
type Trial = (typeof plan)[number] & {
  arm:string; ms:number; observed:string; incomplete:boolean; requests?:number; tokens?:number
}
const rows:Trial[]=await Bun.file(target.name!).json()
const summary=[]
for(const arm of ["reference","prompt"]) {
  const trials=rows.filter(r=>r.arm===arm)
  if(!Bun.deepEquals(trials.map(({name,expected,digest,first})=>({name,expected,digest,first})),plan))
    throw Error("Changed or incomplete timing panel")
  const times=trials.map(r=>r.ms).sort((a:number,b:number)=>a-b)
  const middle=times.length/2
  const errors=trials.filter(r=>r.incomplete || r.expected!==r.observed)
  if(errors.length) console.log(arm,"timing failures",errors)
  summary.push({
    build:arm==="reference" ? beforeDiscovery.slice(0,7) : "unified",
    correct:(trials.length-errors.length)+"/"+trials.length,
    incomplete:trials.filter(r=>r.incomplete).length,
    "recorded requests":trials.every(r=>r.requests!=null) ? trials.reduce((n,r)=>n+r.requests!,0) : "unavailable",
    "input tokens":trials.every(r=>!r.incomplete && r.tokens!=null) ? trials.reduce((n,r)=>n+r.tokens!,0) : "unavailable",
    "median ms":(times[middle-1]!+times[middle]!)/2,
    "p95 ms":times[Math.ceil(.95*times.length)-1]
  })
  if(arm==="prompt" && errors.length) process.exitCode=1
}
console.log("Separate recorded hook timing trials · includes incomplete attempts")
console.table(summary)
