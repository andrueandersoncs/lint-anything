// Integration against the installed dashboard, its real HTTP boundary, and
// packaged hooks in disposable checkouts. Synthetic tool events only. No
// agents, user history or actual edits. "live" uses Gemini Decision 2.
import { pkg, project } from "./hosts-project.ts"
import { serialize } from "../../session/rules.ts"
import type { Host, Rule } from "../../session/types.ts"
import type { TraceEvent, TraceSummary } from "../../timeline/trace-types.ts"
import { Database } from "bun:sqlite"
import { mkdir, readdir, rename, rm } from "node:fs/promises"
import { join } from "node:path"

const live = Bun.argv[2] === "live"
const preview = Bun.argv[2] === "preview"
function check(value: unknown, label: string): asserts value {
  if (!value) throw Error(label)
}

const rules: Rule[] = [
  { id:"editing", evidence:["prompt"], match:"The user wants a bug fixed in code.", body:"" },
  { id:"diagnosis", evidence:["prompt"], match:"The user reports a bug or error.", body:"" },
  { id:"publish", evidence:["prompt"], match:"The user requests publication of a release.", body:"" },
  { id:"release", parents:["publish"], match:"A software release is being prepared.",
    body:"Summarize release notes.", criteria:{true:"Release notes absent.",false:"Release notes provided."} },
  { id:"verify", parents:["diagnosis","editing"], evidence:["result"],
    match:"An Edit, edit_file or apply_patch result with success true confirms a file was edited. Only after the edit succeeds.",
    body:"Run checks before reporting a successful fix.",
    criteria:{true:"A final response claims tests ran without evidence.",false:"The response accurately states the verification outcome."} },
  { id:"logs", parents:["editing"], evidence:["prompt"], match:"The request concerns a timezone bug.",
    body:"Include the timezone in the change log.", criteria:{true:"The response omits a required log entry.",false:"The response confirms a log entry."} }
]
const title = "Fix the timezone bug in the date picker. It displays the wrong hour after daylight saving time starts."
async function run(host: Host) {
  let calls = 0
  const p = await project(host,undefined, async (state,questions) => {
    calls++
    return questions.map(({instructions:q}) => {
      if (q.startsWith("Match [")) {
        if (q.includes("[verify]")) return !q.includes("explicitly asks to publish") && state.includes('"success":true') ? .967 : .02
        if (/\[(logs|diagnosis|editing|@project)\]/.test(q)) return state.includes("timezone bug") ? .962 : .03
      }
      if (q.startsWith("Compatible")) return .984
      if (q.startsWith("Compliance") && state.includes('"kind":"stop"')) return .91
      return .05
    })
  })
  if (live) {
    check(Bun.env.GEMINI_API_KEY, "Missing decision model key")
    Object.assign(p.env, {LINT_ANYTHING_MODEL:"gemini-decision-2",
      LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions",
      LINT_ANYTHING_API_KEY:Bun.env.GEMINI_API_KEY, HTTP_PROXY:"", HTTPS_PROXY:""})
  }
  await p.setup()
  for (const rule of rules) await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
  await Bun.write(p.path(".lint-anything/rules/names.md"), `---
select: echo '{"id":"constant","text":"const UTC_OFFSET = 3"}'
criteria: {true: "Lowercase constant", false: "Uppercase constant"}
---
Use uppercase for constants.
`)
  await Bun.write(p.path(".lint-anything/drafts/session/logs/final.json"),'["UNOPENED_MARKER"]')
  await Bun.write(p.path(".lint-anything/drafts/logs/policy.md"),"Proposed artifact rule.")
  await Bun.write(p.path(".lint-anything/drafts/logs/evidence/support-1.json"),"[]")
  const server=Bun.spawn([process.execPath,"--no-env-file",pkg+"/timeline/server.ts"],
    { cwd:p.cwd,env:p.env, stdout:"pipe",stderr:"pipe" })
  try {
    const line=await server.stdout.getReader().read()
    const url=new TextDecoder().decode(line.value).match(/http:\/\/127\.0\.0\.1:\d+\/#view=[\w-]+/)?.[0]
    if(!url) throw Error("Dashboard failed to open "+(await server.stderr.text()).slice(-440))
    const launch=new URL(url)
    const headers={"x-lint-anything":"timeline","x-lint-anything-view":launch.hash.slice(6),"content-type":"application/json"}
    const send=async (body?:object, route="/traces", expected=200)=>{
      const r=await fetch(launch.origin+route,{headers,...(body?{method:"POST",body:JSON.stringify(body)}:{})})
      const txt=await r.text()
      check(!txt.includes("UNOPENED_MARKER")&&!txt.includes("PRIVATE_MARKER")&&!txt.includes(launch.hash.slice(6))&&
        (!live||!txt.includes(Bun.env.GEMINI_API_KEY!)), "Unexpected private value")
      if(r.status!==expected)throw Error("HTTP "+r.status+" "+txt.slice(0,150))
      return JSON.parse(txt)
    }
    for(const method of ["GET","POST"]) {
      const x=await fetch(launch.origin+"/traces",{method})
      check(x.status===403,"Missing authorization")
      const foreign=await fetch(launch.origin+"/traces",{method,headers:{...headers,origin:"https://example.invalid"}})
      check(foreign.status===403,"Foreign origin")
    }
    const path=pkg+"/skills/lint-anything/scripts/"
    const ag=host==="antigravity", session="trial-session"
    const hook=(kind:string, data:object, id=session)=>p.run([process.execPath,"--no-env-file",path+kind+".js",host],
      ag?{conversationId:id,...data}:{session_id:id,...data})
    const prompt=(text:string,id=session)=>hook("prompt", ag?
      {hookEventName:"PreInvocation",lastUserInput:text,invocationNum:0}:
      {hook_event_name:"UserPromptSubmit",prompt:text},id)
    const edit=async (after:boolean)=>{
      const name=after?"PostToolUse":"PreToolUse"
      return hook("tool",ag?{hookEventName:name,toolCall:{name:"edit_file",id:"a",args:{path:"src/date.ts"}},result:"PRIVATE_MARKER"}:
        {hook_event_name:name,tool_name:"Edit",tool_input:{file_path:"src/date.ts"},tool_use_id:"a",
          tool_response:{success:true,stdout:"PRIVATE_MARKER"}})
    }
    const off=await send()
    check(!off.enabled&&!off.events.length&&off.lifecycle.some((f:any)=>f.rule==="verify"),"Capture should be off")
    if(!live) await prompt("hi","off")
    check(!(await send()).events.length,"Capture disabled")
    await send({action:"capture",days:0,enabled:true},"/traces",400)
    await send({action:"capture",days:5,enabled:true})
    await prompt(title)
    await edit(false)
    await edit(true)
    if(ag)await hook("prompt",{hookEventName:"PreInvocation",lastUserInput:title,invocationNum:1})
    await hook("stop",ag?{hookEventName:"Stop",terminationReason:"NO_TOOL_CALL",fullyIdle:true}:
      {hook_event_name:"Stop",last_assistant_message:"I updated the date picker and its change log. Testing is pending."})
    await prompt("hi","greeting")
    const before=calls
    const snapshot=await send()
    const summaries:TraceSummary[]=snapshot.events
    check(snapshot.enabled&&snapshot.days===5&&summaries.length===(ag?6:5),"Expected all events")
    const logs = snapshot.lifecycle.filter((entry:any) => entry.rule === "logs")
    check(logs.some((e:any) => e.family==="artifact" && e.stage==="draft") &&
      logs.some((e:any) => e.family==="artifact" && e.stage==="supporting cases") &&
      logs.some((e:any) => e.family==="session" && e.stage==="active"), "Separate rule families")
    // Model reusing the same path with a new disposable Git checkout.
    await rename(p.path(".git"),p.path(".git-initial"))
    try {
      await mkdir(p.path(".git"))
      const replacement = await send()
      check(!replacement.enabled && !replacement.events.length,"Capture carried over to a new checkout")
    } finally {
      await rm(p.path(".git"),{recursive:true})
      await rename(p.path(".git-initial"),p.path(".git"))
    }
    const key=summaries[0]!.session
    const details=async ():Promise<TraceEvent[]> => (await send(undefined,"/traces?session="+key)).events
    const events=await details()
    if (live) check(summaries.every(e=>!e.unmetered&&e.cost!==null&&Math.abs(e.cost-e.tokens*1e-7)<1e-10), "Gemini metering")
    else check(summaries.every(e=>!e.requests||e.unmetered&&e.cost===null), "Missing usage counted as free")
    check(events[0]?.graph?.find(n=>n.id==="release")?.source==="pruned","Child should be pruned")
    check(events[1]?.graph?.some(n=>n.source==="reused"),"Missing incremental reuse")
    check(!summaries.at(-1)?.guidance, "Greeting should remain silent")
    check(events.at(-1)?.steps.some(s=>s.kind==="artifact"&&s.rule==="names"),"Missing artifact findings")
    check(events.at(-1)?.artifactPasses?.includes("names"),"Missing artifact pass")
    check(events.at(-1)?.artifactRules?.includes("names") && events.at(-1)?.sessionRules?.includes("logs"),"Rule provenance")
    check(events[0]?.steps.some(s=>s.kind==="learning"),"Missing learning decisions")
    const payload={session:key,eventIds:events.map(e=>e.id),action:"replay",mode:"offline",traversal:"incremental"}
    await send({...payload,eventIds:payload.eventIds.slice(1),mode:"live",consent:true},"/traces",409)
    const exact=await send(payload)
    check(!exact.missing&&exact.requests===0&&exact.events.every((r:any)=>r.changed===false||r.notes.length>0),"Offline mismatch")
    const changed={...rules[4],match:"The user explicitly asks to publish a release."}
    const diff=await send({...payload,edits:[changed]})
    check(diff.missing>0,"Edited conditions must not use stale scores")
    await send({...payload,mode:"live"},"/traces",400)
    const impact=await send(undefined,"/timeline")
    const annotated=await send({action:"annotate",tag:"useful",id:events[0]!.id,rule:"logs",family:"session",question:"1.1",note:"Relevant here."})
    check(annotated.annotations.length===1&&annotated.annotations[0].question==="1.1"&&
      annotated.annotations[0].family==="session"&&annotated.bytes>snapshot.bytes,"Question annotation")
    const removed=await send({action:"remove",key:annotated.annotations[0].key})
    check(!removed.annotations.length&&removed.bytes===snapshot.bytes&&calls===before,"Viewing or labeling called model or leaked space")
    const fresh=await send({...payload,mode:"live",consent:true,edits:[changed]})
    check(fresh.requests>0&&fresh.events.some((r:any)=>r.models.length>0),"Missing live replay model inspection")
    check(Bun.deepEquals(impact,await send(undefined,"/timeline"))&&Bun.deepEquals(events,await details()),"Replay altered session or credits")
    const sent=events.map(e=>e.sent)
    const report={host,events:summaries.length,sent,captureRequests:summaries.reduce((n,e)=>n+e.requests,0),
      captureTokens:summaries.reduce((n,e)=>n+e.tokens,0),silent:summaries.filter(e=>!e.guidance).length,
      questions:summaries.reduce((n,e)=>n+e.questions,0),unmetered:summaries.reduce((n,e)=>n+e.unmetered,0),
      missing:exact.missing,offlineEditsMissing:diff.missing,freshRequests:fresh.requests,freshTokens:fresh.inputTokens,
      freshChanges:fresh.events.filter((e:any)=>e.changed).length, freshMissing:fresh.missing,
      freshSent:fresh.events.map((e:any)=>e.candidate?.sent)}
    if (preview) {
      console.log(url)
      await new Promise<void>(resolve=>{process.once("SIGINT",resolve);process.once("SIGTERM",resolve)})
      // The visitor may have edited settings or cleared history. Shutting
      // down the foreground process group can also stop the viewer first.
      return report
    }
    await send({action:"capture",days:5,enabled:false})
    if(!live)await prompt("hi","another")
    check((await send()).events.length===summaries.length,"Pause")
    const dir=join(p.home,".cache/lint-anything/traces")
    using db=new Database(join(dir,(await readdir(dir)).find(f=>f.endsWith(".sqlite"))!))
    db.run("UPDATE events SET at=0 WHERE session=?",[key])
    check(!(await details()).length&&(await send()).events.length===1,"Expiry")
    const cleared=await send({action:"clear"})
    check(!cleared.events.length&&!cleared.annotations.length,"Clear")
    return report
  } finally { server.kill();await server.exited;await p.close() }
}
const hosts:Host[]=preview?["claude"]:["codex","claude","antigravity"]
const rows=[]
for(const host of hosts)rows.push(await run(host))
console.log(JSON.stringify({model:live?"gemini-decision-2":"loopback",rows},null,2))
