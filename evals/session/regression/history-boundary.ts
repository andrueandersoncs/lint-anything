// Separate conversation identity, active history, and hook delivery identity.
// Exercise the private live database only under a disposable HOME.
import assert from "node:assert/strict"
import { pkg, project } from "../hosts-project.ts"
import { hash, serialize } from "../../../session/rules.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { normalize } from "../../../session/hosts.ts"
import { receive, commit } from "../../../session/state.ts"
import { replayTrace } from "../../../timeline/trace-replay.ts"
import { recent } from "../../../learning/transcript.ts"
import type { TraceEvent } from "../../../timeline/trace-types.ts"
import type { Hook, Host } from "../../../session/types.ts"

const version = "00000000-0000-4000-8000-000000000001"
const next = "00000000-0000-4000-8000-000000000002"
const transcript = (id:string,v?:string) => "/tmp/rollout-2026-12-21T15-30-00-"+id+(v?"_"+v:"")+".jsonl"
function prompt(host:Host, id:string, text:string, step:number, v?:string) {
  return host === "antigravity" ?
    {hookEventName:"PreInvocation",conversationId:id,invocationNum:0,initialNumSteps:step,lastUserInput:text} :
    {hook_event_name:"UserPromptSubmit",session_id:id,turn_id:"turn"+step,event_id:"event"+step,prompt:text,
      ...host==="codex" && {transcript_path:transcript(id,v)}}
}
function rewind(id:string,step:number) {
  return {hook_event_name:"Interrupt",reason:"rewind",session_id:id,turn_id:"turn"+step,event_id:"interrupt"}
}
async function reservation(hook:Hook) {
  const delivery=await receive(hook)
  assert(delivery && !delivery.skip)
  return delivery
}
async function races(host:Host) {
  const id = "private-"+host
  const original = normalize(prompt(host,id,"First",1),host)!
  const prior = await reservation(original)
  prior.state.context={key:"old",facts:[["old",{at:0,via:[]}]]}
  prior.state.active=[{id:"old",key:hash("case"),version:hash("rule"),disclosed:true,pending:true}]
  prior.state.matches={format:"old",scores:{prior:1}}
  prior.state.invitation="miss"
  assert(commit(prior))
  assert((await receive(original))?.skip)
  const resume=normalize(prompt(host,id,"Next",7),host)!
  const same=await reservation(resume)
  assert.equal(same.state.context?.key,"old")
  assert.equal(same.previous?.scores.prior,1)
  assert.equal(same.prior[0]?.text,"First")
  same.state.matches=prior.state.matches
  same.state.invitation="miss"
  assert(commit(same))

  const oldRequest:Hook={...resume,id:"tool",event:{kind:"request",call:"tool",tool:"Read"}}
  const pending=await reservation(oldRequest)
  pending.state.events.at(-1)!.denied=true
  const interrupt=normalize(rewind(id,7),"claude")!
  if(host==="claude") {
    const cancel=await receive(interrupt)
    assert(cancel?.skip && cancel.historyReset && cancel.retired?.[0]?.ended)
  }
  const replaced=normalize(prompt(host,id,"First",1,version),host)!
  const fresh=await reservation(replaced)
  if(host!=="claude") assert(fresh.historyReset && fresh.retired?.[0]?.ended)
  assert.notEqual(fresh.id,prior.id)
  assert.deepEqual(fresh.state.seen,[fresh.id])
  assert.equal(fresh.state.events.length,1)
  assert.deepEqual(fresh.state.active,[])
  assert(!fresh.previous && !fresh.previousInvitation && !fresh.state.context && !fresh.prior.length)
  assert((await receive(replaced))?.skip)
  const request=await reservation({...oldRequest,turn:replaced.turn,rollout:replaced.rollout,transcript:replaced.transcript})
  assert(!commit(pending),"A slow denial attached to the replacement call")
  assert(!commit(prior),"A slow prompt attached to the replacement history")
  assert(commit(request))
  if(host==="codex") {
    for(const stale of [original,resume,oldRequest,{...original,canceled:true,event:undefined}])
      assert((await receive(stale))?.skip)
    const annotation="<response-annotations>"+JSON.stringify([{text:"Answer",annotation:"Replace"}])+"</response-annotations>"
    const edited = normalize(prompt(host,id,annotation,1,next),host)!
    assert(edited.annotated && !edited.transcript && edited.rollout===next)
    const branch=await reservation(edited)
    assert(branch.historyReset && branch.state.events.length===1)
    assert((await receive(replaced))?.skip)
  } else if(host==="claude") {
    const late=await receive(interrupt)
    assert(late?.skip && !late.retired)
    const path=process.cwd()+"/"+id+".jsonl"
    const row=(uuid:string,parentUuid:string|null,text:string,isSidechain=false)=>({
      uuid,parentUuid,isSidechain,sessionId:id,cwd:process.cwd(),type:"user",message:{role:"user",content:text}})
    const chain=[row("A",null,"shared"),row("B","A","abandoned"),row("C","A","current"),row("D","B","aside",true)]
    const excerpt=async(rows:typeof chain)=>{
      await Bun.write(path,rows.map(r=>JSON.stringify(r)).join("\n")+"\n")
      return recent(path,id)
    }
    assert.equal(await excerpt(chain),"user: shared\nuser: current")
    assert.equal(await excerpt([...chain,row("A",null,"duplicate")]),"")
    assert.equal(await excerpt([row("A","B","first"),row("B","A","second")]),"")
  } else {
    const changed=await reservation(normalize(prompt(host,id,"Rewritten",1),host)!)
    assert(changed.historyReset)
    const sameText={...normalize(prompt(host,id,"Again",3),host)!,promptStamp:hash("t1")}
    await reservation(sameText)
    assert((await receive(sameText))?.skip)
    const retyped=await reservation({...sameText,promptStamp:hash("t2")})
    assert(retyped.historyReset)
    const late=await receive({host, session:id, event:{kind:"stop"},promptStamp:sameText.promptStamp})
    assert(late?.skip)
    assert(commit(retyped))
    await reservation({host,session:id,event:{kind:"prompt",text:"No step supplied"}})
    await reservation({host,session:id,lastInput:"No step supplied",event:{kind:"stop",text:"Done"}})
  }
}

if (Bun.argv[2]==="--private-checkout") {
  assert(process.cwd().startsWith(process.env.HOME!+"/checkout"))
  await races(Bun.argv[3] as Host)
  process.exit(0)
}

for (const host of ["codex","claude","antigravity"] as const) {
  const p=await project(host,undefined,async(state,questions)=>questions.map(q=>
    q.instructions===scenarioQuestion("Orchard work.").instructions ? Number(state.includes("Orchard")) :
      Number(q.instructions===scenarioQuestion("Reporting.").instructions)))
  try {
    await p.run([process.execPath,"--no-env-file",import.meta.path,"--private-checkout",host])
    await p.setup()
    const session="tree-"+host
    const api=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
      'import {changeTrace,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
    await api('changeTrace({action:"capture",enabled:true,days:1})')
    await Bun.write(p.path(".lint-anything/session/topic.md"),serialize({
      id:"topic",context:{on:"prompt",keep:true},body:"",match:"Orchard work."}))
    await Bun.write(p.path(".lint-anything/session/ready.md"),serialize({
      id:"ready",parents:["topic"],context:{on:"prompt"},body:"Include the yield.",match:"Reporting.",
      enforce:{event:"stop"},criteria:{true:"Missing yield.",false:"Includes yield."}}))
    const run=(script:string,event:object)=>p.run([process.execPath,"--no-env-file",
      pkg+"/dist/scripts/"+script+".js",host],event)
    const initial=prompt(host,session,"Orchard",2)
    assert((await run("prompt",initial)).includes("Include the yield."))
    assert((await run("prompt",prompt(host,session,"Continue",5))).includes("Include the yield."))
    if (host==="claude") await run("tool",rewind(session,5))
    await run("prompt",prompt(host,session,"Continue",2,version))
    const events:TraceEvent[]=JSON.parse(await api('console.log(JSON.stringify(readTraces("'+hash(host+":"+session)+'")))'))
    const replacement=events.at(-1)!
    assert.equal(replacement.prefix?.length,1)
    assert.deepEqual(replacement.sent,[])
    assert.equal(replacement.graph?.find(n=>n.id==="ready")?.applicable,false)
    assert.equal(events.flatMap(e=>e.steps).filter(s=>s.kind==="historyBoundary").length,1)
    const replay=await replayTrace(events,{mode:"offline",traversal:"incremental"})
    assert.equal(replay.missing,0)
    assert.equal(replay.events.at(-1)?.changed,false)
    assert(!replay.events.at(-1)?.notes.some(note=>note.includes("Restored the recorded")))
    console.log(host,"verified ordinary resume, replacement, redelivery, in-flight commits, and offline replay")
  } finally {await p.close()}
}
