// Same messages, independent hook sessions, one recorded score per distinct
// model input. Exercise the actual packaged hook, including trace and signals.
import { leadScope, practiceScope } from "../../../session/learning.ts"
import { project, pkg } from "../hosts-project.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"
import { live, recorded } from "../authoring-tree/decision.ts"
import { beforeDiscovery, reference } from "../authoring-tree/passages/reference.ts"

import { cases, file, practice } from "./cases.ts"
if (live && !process.env.GEMINI_API_KEY && process.env.LINT_ANYTHING_API_KEY)
  process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../discovery/scores")
const previous=await reference(beforeDiscovery)
const p=await project("codex",undefined,ask)
const scripts=pkg+"/skills/lint-anything/scripts/"
const traces=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
  `import {changeTrace,traceIndex,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code])
try {
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  await traces('changeTrace({action:"capture",enabled:true,days:1})')
  await Bun.write(p.path(scripts+"reference.js"),previous)
  let failures=0
  for(const [i,[name,prompt,expected]] of cases.entries()) {
    const results=[]
    for(const arm of ["reference","prompt"]) {
      const output=await p.run([process.execPath,"--no-env-file",scripts+arm+".js","codex"],
        {session_id:"discovery-"+arm+"-"+i,hook_event_name:"UserPromptSubmit",prompt})
      const trace:TraceEvent=JSON.parse(await traces('console.log(JSON.stringify(readTraces(traceIndex().events.at(-1).session).at(-1)))'))
      const offers=trace.steps.find(s=>s.kind==="offers")
      const agent=/Session (practices|learning):/.test(output)
      const artifact=output.includes("Session token ")
      if(trace.incomplete || !offers || offers.session!==agent || offers.artifact!==artifact ||
        trace.offers!==Number(agent)+Number(artifact)) throw Error("Incomplete or inconsistent "+name+" "+arm)
      const evidence = [...output.matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
      const quotes = [...output.matchAll(/Session token ([a-f0-9]{16})\. Source token ([a-f0-9]{32})/g)]
      if(evidence.length!==Number(agent) || quotes.length!==Number(artifact)) throw Error("Missing or duplicate source "+name)
      if(agent || artifact) await p.run([process.execPath,"--no-env-file","-e",`
        import {peek,withCache} from "./${pkg}/timeline/private-cache.ts"
        const {agent,file,scope,text}=await Bun.stdin.json()
        withCache("read",db=>{
          if(agent) {
            const [_,session,id]=agent
            const lead=peek(db,scope,id)
            if(lead?.session!==session || lead.text!==text || lead.origin!=="live") throw Error("Incorrect practice source")
          }
          if(file) {
            const [_,session,id]=file
            const feedback=peek(db,session,id)
            if(feedback?.session!==session || feedback.quote!==text || agent?.[2]===id) throw Error("Incorrect file source")
          }
        })`],{agent:evidence[0],file:quotes[0],
          scope:evidence[0] && (output.includes("Session learning:") ? leadScope : practiceScope)(evidence[0][1]!),text:trace.event?.text})
      if(arm==="prompt") {
        const graphs=trace.steps.filter(s=>s.kind==="detector" && ["discovery","live","files"].includes(String(s.name)))
        const review=trace.steps.some(s=>s.kind==="detector" && s.name==="file-review")
        if((name==="veto" || name==="temporary") && review) throw Error("Unnecessary file check after veto")
        if(graphs.length!==1 || graphs[0]?.name!=="discovery") throw Error("Missing unified decision "+name)
      }
      results.push(agent ? artifact ? "both" : "practice" : artifact ? "file" : "silent")
    }
    console.log(name,expected,...results)
    if(results.some(r=>r!==expected)) failures++
  }
  if(failures) throw Error("Discovery mismatches "+failures)
} finally {await p.close()}

// Controlled replays, excluded from the model accuracy count. Change only
// the evidence for an independent file convention or for shared permission.
for(const host of ["codex","claude","antigravity"] as const) {
  let mode="",overrides=0
  const fixture=await project(host,undefined,async(state,questions)=>{
    const scores=await ask(state,questions)
    return questions.map((q,i)=>{
      if(mode==="unavailable" && q.instructions.startsWith("Live restriction:")) {
        overrides++
        return NaN
      }
      if(mode!=="both" && q.instructions.startsWith("Apart from instructions for performing")) {
        overrides++
        return mode==="missing" ? NaN : mode==="uncertain" ? .5 : .01
      }
      return scores[i]
    })
  })
  try {
    await Bun.file(fixture.path(".lint-anything/session/ready.md")).delete()
    await fixture.setup()
    const prompt=file+" "+practice
    for(mode of ["both","duplicate","uncertain","missing","unavailable"]) {
      overrides=0
      const reply=await fixture.run([process.execPath,"--no-env-file",scripts+"prompt.js",host],
        host==="antigravity" ? {hookEventName:"PreInvocation",invocationNum:0,conversationId:mode,lastUserInput:prompt} :
          {session_id:mode,hook_event_name:"UserPromptSubmit",prompt})
      if(overrides!==Number(mode!=="both") || /Session (practices|learning):/.test(reply)!==(mode!=="unavailable") ||
        reply.includes("Session token ")!==(mode==="both") || reply.includes("Source token ")!==(mode==="both"))
        throw Error("Incorrect branch isolation "+host+" "+mode+" "+overrides)
    }
    console.log(host,"passed simultaneous, duplicate, uncertain and incomplete evidence checks")
  } finally {await fixture.close()}
}
