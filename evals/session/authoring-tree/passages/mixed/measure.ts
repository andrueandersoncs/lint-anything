import { practiceScope } from "../../../../../session/learning.ts"
import { hash } from "../../../../../session/rules.ts"
import type { TraceEvent } from "../../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../../src/model-trace.ts"
import { pkg, project } from "../../../hosts-project.ts"
import { model, url } from "../../../incremental-plan.ts"

export async function measure(bundle:Uint8Array, script:string, id:string, prompt:string, diagnostic:boolean, refinement?:string, recovery?:string, turn?:string) {
  const p = await project("codex")
  try {
    if (turn) await Bun.write(p.path(".lint-anything/learning/turn.md"),turn)
    if (recovery) await Bun.write(p.path(".lint-anything/learning/recovery.md"),recovery)
    if (refinement) await Bun.write(p.path(".lint-anything/learning/field.md"),refinement)
    const scripts = pkg+"/skills/lint-anything/scripts/"
    if (script==="reference") await Bun.write(p.path(scripts+"reference.js"),bundle)
    Object.assign(p.env,{LINT_ANYTHING_MODEL:model,LINT_ANYTHING_ENDPOINT:url,
      LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY || process.env.LINT_ANYTHING_API_KEY,
      NO_PROXY:new URL(url).hostname, HTTP_PROXY:"", HTTPS_PROXY:""})
    const inspect = (code:string,data?:unknown) => p.run([process.execPath,"--no-env-file","-e",
      `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code],data)
    await inspect('changeTrace({action:"capture",enabled:true,days:1})')
    const session_id = script+id
    const session = hash("codex:"+session_id)
    const start = performance.now()
    const reply = await p.run([process.execPath,"--no-env-file",scripts+script+".js","codex"],
      {session_id,turn_id:"first",hook_event_name:"UserPromptSubmit",prompt}).catch(()=>null)
    const ms = Math.round((performance.now()-start)*100)/100
    const handles = [...(reply??"").matchAll(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/g)]
    const {events,usable}:{events:TraceEvent[],usable:boolean} = JSON.parse(await inspect(`
      import {peek,withCache} from "./${pkg}/timeline/private-cache.ts"
      const {session,scope,source} = await Bun.stdin.json()
      const seed = source && withCache("read",db=>peek(db,scope,source))
      console.log(JSON.stringify({events:readTraces(session), usable:seed?.session===session &&
        seed.origin==="live" && seed.action==="candidate" && seed.passages?.length>1}))`,
      {session,scope:practiceScope(session),source:handles[0]?.[2]}))
    const event = events[0]
    const errors = [...event?.modelErrors??[]]
    const batches = event?.steps.filter(s=>s.kind==="model") as unknown as ModelTrace[] | undefined
    if (reply===null) errors.push("Hook failed")
    if (events.length!==1 || event?.kind!=="prompt" || event.skipped || event.incomplete) errors.push("Missing or incomplete trace")
    if (!batches?.some(b=>b.questions.some(q=>q.instructions.startsWith("Live restriction:"))))
      errors.push("Missing learning decision")
    if (batches?.some(b=>b.providers.some(p=>p.model!==model || p.cached.length))) errors.push("Wrong model or cache hit")
    if (event?.unmetered || !event?.tokens || !event.requests) errors.push("Missing usage")
    if (event?.blocked || event?.interventions?.length) errors.push("Intervention")
    const invited = handles.length===1 && handles[0]?.[1]===session && usable && !!reply?.includes("Session practices:")
    const offers = event?.steps.find(s=>s.kind==="offers")
    if (offers?.artifact || reply?.includes("Session token ")) errors.push("Unexpected file suggestion")
    if (offers?.session!==invited || !!handles.length!==invited || reply?.includes("Session learning:")) errors.push("Invalid invitation")
    const timeout = errors.some(e=>/timeout|interrupted/i.test(e)) || (!!errors.length && ms>=5000)
    // Keep the original failure diagnosable even when a later retry succeeds.
    // Store timings and outcomes without recording provider payloads.
    const stages = diagnostic || errors.length || ms>=4000 ? batches?.map(b=>({
      source:b.source,check:b.questions[0]?.instructions.split(":")[0],
      ms:b.ms,status:b.status,attempts:b.providers.flatMap(p=>p.requests.flatMap(r=>r.attempts.map(a=>a.ms))),
      transport:b.providers.flatMap(p=>p.requests.map(r=>({tokens:r.tokens,
        attempts:r.attempts.map(a=>({offsetMs:a.started-b.started,ms:a.ms,status:a.status,error:a.error}))
      })))
    })) : undefined
    const unavailable=event?.steps.filter(s=>s.kind==="unavailable").map(s=>s.phase)
    return {ms,invited,stages,unavailable,requests:event?.requests??null,questions:event?.questions??null,tokens:event?.tokens??null,timeout,errors}
  } finally { await p.close() }
}
