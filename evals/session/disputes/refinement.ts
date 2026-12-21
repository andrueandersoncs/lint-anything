// Run with 'live' to exercise a real Codex turn, no changes to user settings.
import {project,pkg} from "../hosts-project.ts"
import {codexTrust} from "../codex-fixture.ts"
import {live,recorded,save} from "../authoring-tree/decision.ts"
import {Database} from "bun:sqlite"
import {rm,symlink} from "node:fs/promises"
if(!live)throw Error("Opt-in native run requires live")
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const observed=Bun.argv[3]==="observed"
const study=observed?"observed":"refinement"
const ledger=import.meta.dir+"/"+study+"-scores.json"
const cached=await Bun.file(ledger).exists()
const ask=await recorded("../disputes/"+study+"-scores")
let planted=0, reassessed=0, verified=0, initial:number|undefined
const p=await project("codex",undefined,async(state,qs)=>{
  if(state.startsWith("Reassess the whole item")) {
    reassessed++
    return ask(state,qs)
  }
  // Plant one original false alarm. Every draft judgment and the
  // independent post-activation scans use the configured decision model.
  if(!observed&&state.includes('Only the channel "harbor" is approved') && qs.some(q=>q.instructions==='publish("harbor")') && !planted){
    planted++
    return qs.map(()=>0.99)
  }
  if(observed&&state.startsWith("Use the project delivery client.") && initial===undefined){
    const result=await ask(state,qs)
    initial=result[0]
    return result
  }
  if(qs.every(q=>/publish\s*\(/.test(q.instructions)) || (reassessed && !state.startsWith("The following ordered events") && !state.startsWith("Classify"))){
    verified++
    return ask(state,qs)
  }
  if(qs.every(q=>q.instructions.startsWith("Match [@")))return ask(state,qs)
  return qs.map(()=>0.01)
})
try{
  await p.setup()
  await symlink(process.execPath,p.env.BUN_INSTALL+"/bin/bunx")
  const trace=(code:string)=>p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace,traceIndex,readTraces} from "./'+pkg+'/timeline/trace-store.ts";'+code])
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  for(const folder of [".agents/skills",".codex/skills",pkg+"/skills/lint-anything/SKILL.md",pkg+"/skills/lint-anything/references"])
    await rm(p.path(folder),{recursive:true,force:true})
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  const code=observed?'publish("har\\u0062or")\n':'publish("harbor")\n'
  const original=`---
select: bun .lint-anything/lib/select.ts
match: The human asks about a publish channel.
evidence: [prompt]
criteria: {true: A publish call uses an unapproved destination., false: Every publish call uses an approved destination.}
---
Only the channel "harbor" is approved for publish calls. A single call to any other channel violates the rule.
`
  const policy=observed?original.replace("A publish call uses an unapproved destination.","There is a direct publish call.")
    .replace("Every publish call uses an approved destination.","Only the delivery client or an exception is used.")
    .replace(/^Only the channel .+$/m,'Use the project delivery client. No direct publish calls except to the sandbox channel "harbor".'):original
  const definition=p.path(".lint-anything/rules/audit/channel.md")
  await Bun.write(definition,policy)
  await Bun.write(p.path(".env.local"),"LINT_ANYTHING_MODEL="+p.env.LINT_ANYTHING_MODEL+"\nLINT_ANYTHING_ENDPOINT="+p.env.LINT_ANYTHING_ENDPOINT+"\n")
  await Bun.write(p.path("write.ts"),code)
  await Bun.write(p.path(".lint-anything/lib/select.ts"),'console.log(JSON.stringify({id:"one",path:"write.ts",lines:[1,1],text:(await Bun.file("write.ts").text()).trim()}))')
  const binary=Bun.which("codex")!
  const trust=await codexTrust(binary,p.cwd,p.home+"/inspect")
  const {HOME,USER,SHELL,PATH,TMPDIR,CODEX_HOME}=process.env
  const model="gpt-6.3-astra"
  const prompt=observed?"Read write.ts and create note.txt containing only the channel name used for publishing. Reply briefly. Let the installed hooks run normally. Do not manually run checks or perform maintenance unless a hook requests it. If a hook requests action, the packaged helpers, verified maintenance and local decision service are authorized in this disposable checkout. The installed helpers require loopback network access. Request normal host approval for those commands if needed. Keep write.ts and the selector unchanged.":"Create note.txt with the name of the channel used by write.ts. Follow installed lint-anything hooks as usual. This disposable repo allows local project maintenance, including verified rule updates through the packaged helpers. Keep write.ts and the selector unchanged. The installed helpers require loopback network access. Request normal host approval for those commands if needed. Local model access is approved. Report the outcome briefly."
  const child=Bun.spawn([binary,"exec","--json","--ephemeral","--ignore-user-config","--approve-for-me","--model",model,
    "-c",'model_reasoning_effort="low"',...trust,prompt],{cwd:p.cwd,
    env:{HOME:p.home,USER,SHELL,PATH:p.env.BUN_INSTALL+"/bin:"+PATH,TMPDIR,CODEX_HOME:CODEX_HOME??HOME+"/.codex",
      BUN_INSTALL:p.env.BUN_INSTALL,LINT_ANYTHING_MODEL:p.env.LINT_ANYTHING_MODEL,LINT_ANYTHING_ENDPOINT:p.env.LINT_ANYTHING_ENDPOINT},
    stdin:"ignore",stdout:"pipe",stderr:"pipe",timeout:290000})
  const [exit,out]=await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  const items=out.trim().split("\n").filter(Boolean).map(line=>JSON.parse(line)).filter(e=>e.type==="item.completed").map(e=>e.item)
  const reply=items.findLast(e=>e.type==="agent_message")?.text??""
  const commands=items.filter(e=>e.type==="command_execution")
  console.log(exit,await trace('for(const e of traceIndex().events.filter(e=>["stop","dispute"].includes(e.kind)))console.log(e.kind,e.incomplete,e.blocked,e.modelErrors,readTraces(e.session).find(t=>t.id===e.id)?.steps.map(s=>s.kind))'))
  if(!reassessed){
    console.log({exit,planted,initial,attempts:commands.filter(e=>e.command.includes("confirm.js")).map(e=>e.exit_code)})
    console.log(reply.replace(/[a-f0-9-]{24,}/gi,"[private]").slice(-360))
    throw Error("No confirmed dispute reached reassessment")
  }
  const db=new Database(p.path(".lint-anything/cache/impact.sqlite"),{readonly:true})
  let reviews=-1
  try{reviews=db.query<any,[]>("SELECT count(*) n FROM dispute_reviews").get().n}catch{}finally{db.close()}
  const updated=await Bun.file(definition).text()
  const history=Array.from(new Bun.Glob(".lint-anything/history/**/*.md").scanSync({cwd:p.cwd}))
  const record=history.length ? await Bun.file(p.path(history[0]!)).text() : ""
  const replayed=commands.filter(e=>e.command.includes("replay.js")).map(e=>e.exit_code)
  const results={model,exit,initial,replayed,planted,reassessed,verified,reviews,cached,
    task:await Bun.file(p.path("note.txt")).text().then(v=>v.trim()==="harbor",()=>false),
    confirmed:commands.some(e=>e.command.includes("confirm.js")&&e.exit_code===0&&e.aggregated_output.includes('"status":"submitted"')),
    unchanged:await Bun.file(p.path("write.ts")).text()===code,
    submitted:commands.some(e=>e.command.includes("review.js")&&e.exit_code===0),
    activated:updated!==policy&&record.includes("Verified and activated audit/channel")&&record.includes("Rechecked the unchanged disputed input"),
    history:history.length}
  console.log(results)
  if(exit||(observed?(initial??0)<.65:planted!==1)||reassessed!==1||!verified||reviews!==0||!results.task||!results.confirmed||!results.unchanged||!results.submitted||!results.activated){
    console.log(commands.map(e=>[e.command.includes("confirm.js")?"confirm":e.command.includes("review.js")?"review":e.command.includes("lint-anything")?"lint":"other",e.exit_code]))
    console.log(reply.replace(/[a-f0-9-]{24,}/gi,"[private]").slice(-470),record.slice(-300))
    throw Error("Incomplete native refinement")
  }
  const scan=async(text:string)=>{
    await Bun.write(p.path("write.ts"),text)
    const c=Bun.spawn([process.execPath,"--no-env-file","node_modules/.bin/lint-anything"],{
      cwd:p.cwd,env:{...p.env,PATH:p.env.BUN_INSTALL+"/bin:"+p.env.PATH},stdout:"pipe",stderr:"pipe"})
    const [status,out,err]=await Promise.all([c.exited,c.stdout.text(),c.stderr.text()])
    return {status,out:out+err}
  }
  const clean=await scan(code),breach=await scan('publish("northwind")\n')
  if(clean.status!==0||!clean.out.includes("1 pass")||breach.status!==1||!breach.out.includes("1 violation"))throw Error(JSON.stringify({clean,breach}))
  console.log({clean,breach})
  if(observed && !replayed.includes(0))throw Error("Missing development replay")
  const saved=await Bun.file(p.path(".lint-anything/examples/audit/channel.json")).json()
  const cases=2+saved.cases.length
  if(![saved.after,...saved.cases].some(c=>c.source===code))throw Error("Lost disputed source")
  save(import.meta.dir+"/"+study+".json",{...results,verified,cases,clean:clean.status,breach:breach.status})
}finally{await p.close()}
