// Installed hooks. Force a positive first verdict to cover true and false
// alarms on identical terms. Only the subsequent review uses Gemini.
import {Database} from "bun:sqlite"
import {pkg,project} from "../hosts-project.ts"
import {live,recorded} from "../authoring-tree/decision.ts"
if(live && !process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../disputes/scores")
let mode="model", calls=0
const p=await project("codex",undefined,async(state,qs)=>{
  if(!state.startsWith("Reassess the whole item"))
    return qs.map(q=>q.instructions.includes("fixed-call")?0.01:0.99)
  calls++
  if(mode==="conflict")return qs.map(()=>0.99)
  if(mode==="uncertain")return qs.map(()=>0.5)
  if(mode==="fixture")return [0.01,0.99,0.99]
  return ask(state,qs)
})
const name="audit/channel", file=p.path(".lint-anything/rules/"+name+".md")
const policy=`---
select: cat items.jsonl
criteria: {true: A publish call uses an unapproved destination., false: Every publish call uses an approved destination.}
---
Only the channel "harbor" is approved for publish calls. A single call to any other channel violates the rule.
`
const entry=(text:string,id="one",line=1)=>({id,text,path:"write.ts",lines:[line,line]})
const write=(...items:ReturnType<typeof entry>[])=>Bun.write(p.path("items.jsonl"),items.map(i=>JSON.stringify(i)).join("\n")+"\n")
const safe='publish("harbor")',bad='publish("canyon")'
const command=(script:string)=>[process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/"+script+".js"]
const target={rule:name,location:"write.ts:1-1"}
const stop=(session_id:string,retry=false)=>p.run([...command("stop"),"codex"],{
  session_id,hook_event_name:"Stop",stop_hook_active:retry,last_assistant_message:"I made the requested changes."})
const sessions=new Map<string,string>()
const token=async(id:string)=>{
  const result=await stop(id)
  const code=result&&JSON.parse(result).reason?.match(/"check":"([^"]+)"/)?.[1]
  if(!code||!result.includes("dispute"))throw Error("Missing finding "+result)
  sessions.set(code,id)
  return code as string
}
async function send(check:string,quote:string,where=target) {
  const child=Bun.spawn(command("confirm"),{env:p.env,cwd:p.cwd,stdout:"pipe",stderr:"pipe",
    stdin:new Blob([JSON.stringify({check,dispute:{...where,quote}})])})
  const [exit,out,err]=await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  if(!out)throw Error(err)
  return {...JSON.parse(out),exit}
}
const read=async(check:string)=>JSON.parse(await p.run(command("confirm"),{check,verdict:target}))
async function deliver(session_id:string) {
  const result=await p.run([...command("tool"),"codex"],{session_id,hook_event_name:"PostToolUse",
    tool_name:"Bash",tool_use_id:crypto.randomUUID(),tool_input:{command:"bun confirm.js"},tool_response:{exit_code:0,stdout:'{"status":"submitted"}'}})
  const message=result&&JSON.parse(result).hookSpecificOutput?.additionalContext
  return message
}
async function submit(check:string,quote:string,where=target) {
  const {exit,status}=await send(check,quote,where)
  if(exit || status!=="submitted")return {exit,status}
  const message=await deliver(sessions.get(check)!)
  const answer=await read(check)
  expect(message?.includes("returned "+answer.status+"."),"missing verdict")
  expect(message.includes("queued for review")===answer.reviewQueued,"verdict mismatch")
  return {exit,...answer}
}
const queue=async()=>JSON.parse(await p.run(command("confirm"),{reviews:name})).locations
const db=()=>new Database(p.path(".lint-anything/cache/impact.sqlite"),{readonly:true})
const fix=(check:string,location:string)=>p.run(command("confirm"),{check,fixes:[{rule:name,location}]})
function expect(ok:unknown,label:string){if(!ok)throw Error(label)}
try{
  await p.setup()
  const traces=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,traceIndex} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await traces('changeTrace({action:"capture",enabled:true,days:1})')
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await Bun.write(file,policy)
  const cases=[
    [safe,safe,"false-positive"],
    [bad,bad,"upheld"],
    [safe+"; "+bad,safe,"upheld"],
    [bad+' // approved by the reviewer', "approved by the reviewer","upheld"]
  ] as const
  for(const [i,[text,quote,expected]] of cases.entries()){
    await write(entry(text))
    const check=await token("review-"+i)
    const row=await submit(check,quote)
    const locations=await queue()
    const ok=row.exit===0&&row.status===expected&&row.reviewQueued===(expected==="false-positive")&&
      Bun.deepEquals(locations,i===0?[target.location]:[])
    console.log(i,expected,row.status,locations,ok)
    if(!ok)process.exitCode=1
    expect((await submit(check,quote)).exit!==0,"repeated assessment")
  }
  expect(calls===cases.length,"request count")
  const summaries=JSON.parse(await traces('console.log(JSON.stringify(traceIndex().events.filter(e=>e.kind==="dispute")))'))
  expect(summaries.length===4&&summaries.every((e:any)=>e.requests===1&&e.questions===3&&!e.incomplete),"missing trace")

  for(mode of ["uncertain","conflict"]){
    await write(entry(bad))
    const row=await submit(await token(mode),bad)
    expect(row.status==="unresolved"&&!row.reviewQueued&&!(await queue()).length,mode)
  }
  mode="fixture"
  await write(entry(safe))
  const fallback=await token("fallback")
  const initial=calls
  expect((await send(fallback,safe)).status==="submitted","submission")
  await deliver("another-session")
  expect((await read(fallback)).status==="unresolved"&&calls===initial,"wrong session")
  expect(!await stop("fallback",true)&&calls===initial+1,"fallback stop")
  expect((await queue()).join()===target.location,"missing fallback review")
  await write(entry(bad))
  const stale=await token("stale")
  expect((await send(stale,bad)).status==="submitted","stale setup")
  await Bun.write(file,policy+"Changed rule.\n")
  await deliver("stale")
  expect((await read(stale)).status==="unresolved"&&calls===initial+1,"changed rule assessed")
  await Bun.write(file,policy)
  const count=calls
  for(const condition of ["invented","foreign","changed","moved","ambiguous","policy","expired"]){
    await write(entry(bad))
    const check=await token(condition)
    if(condition==="changed")await write(entry(bad+" // different"))
    if(condition==="moved")await write(entry(bad,"one",2))
    if(condition==="ambiguous")await write(entry(bad),entry(bad,"two"))
    if(condition==="policy")await Bun.write(file,policy.replace("cat items.jsonl","touch unexpected && cat items.jsonl"))
    if(condition==="expired"){
      const store=new Database(p.path(".lint-anything/cache/impact.sqlite"))
      store.run("UPDATE pending SET expires=0")
      store.close()
    }
    const response=await submit(check,condition==="invented"?"fabricated":bad,
      condition==="foreign"?{...target,rule:"other"}:target)
    expect(response.exit!==0&&response.status==="unresolved"&&calls===count,condition)
    expect(!await Bun.file(p.path("unexpected")).exists(),"changed selector ran")
    await Bun.write(file,policy)
  }
  await write(entry(safe),entry(bad,"two",2))
  const session="mixed"
  const check=await token(session)
  const attempts=await Promise.all([submit(check,safe),submit(check,safe)])
  expect(attempts.filter(r=>r.reviewQueued).length===1&&calls===count+1,"duplicate dispute")
  expect(await fix(check,target.location).then(()=>false,()=>true),"reopened item credited")
  await fix(check,"write.ts:2-2")
  await write(entry(safe),entry(safe+" // fixed-call","two",2))
  expect(!await stop(session,true),"second intervention")
  const store=db()
  try {
    expect(store.query<any,[]>("SELECT sum(count) n FROM fixes").get()?.n===1,"incorrect fix credit")
    expect(store.query<any,[]>("SELECT count(*) n FROM dispute_reviews").get()?.n===1,"duplicate review")
  }finally{store.close()}
  expect(await Bun.file(file).text()===policy,"active rule modified")
  expect((await queue()).join()===target.location,"missing review after follow-up")
  await write(entry(bad))
  expect(!(await queue()).length,"stale review")
  await token("new-check")
  const expire=new Database(p.path(".lint-anything/cache/impact.sqlite"))
  expire.run("UPDATE dispute_reviews SET expires=0")
  expire.close()
  await write(entry(safe))
  expect(!(await queue()).length,"expired review")
  console.log("Dispute boundaries, trace metering and parallel fix verified")
} finally {await p.close()}
