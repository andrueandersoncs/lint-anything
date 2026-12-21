// Run with 'live' to exercise a real Codex turn, no changes to user settings.
import {project,pkg} from "../hosts-project.ts"
import {codexTrust} from "../codex-fixture.ts"
import {live,recorded,save} from "../authoring-tree/decision.ts"
import {Database} from "bun:sqlite"
import {rm,symlink} from "node:fs/promises"
if(!live)throw Error("Opt-in native run requires live")
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ledger=import.meta.dir+"/native-scores.json"
const cached=await Bun.file(ledger).exists()
const ask=await recorded("../disputes/native-scores")
let calls=0
const p=await project("codex",undefined,async(state,qs)=>{
  if(state.startsWith("Reassess the whole item")){
    calls++
    return ask(state,qs)
  }
  return qs.map(q=>q.instructions.includes("publish(")||q.instructions.startsWith("Match [@")?0.99:0.01)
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
  const code='publish("harbor")\n'
  const policy=`---
select: bun select.ts
match: The human asks about a publish channel.
evidence: [prompt]
criteria: {true: A publish call uses an unapproved destination., false: Every publish call uses an approved destination.}
---
Only the channel "harbor" is approved for publish calls. A single call to any other channel violates the rule.
`
  const definition=p.path(".lint-anything/rules/audit/channel.md")
  await Bun.write(definition,policy)
  await Bun.write(p.path(".env.local"),"LINT_ANYTHING_MODEL="+p.env.LINT_ANYTHING_MODEL+"\nLINT_ANYTHING_ENDPOINT="+p.env.LINT_ANYTHING_ENDPOINT+"\n")
  await Bun.write(p.path("write.ts"),code)
  await Bun.write(p.path("select.ts"),'console.log(JSON.stringify({id:"one",path:"write.ts",lines:[1,1],text:(await Bun.file("write.ts").text()).trim()}))')
  const binary=Bun.which("codex")!
  const trust=await codexTrust(binary,p.cwd,p.home+"/inspect")
  const {HOME,USER,SHELL,PATH,TMPDIR,CODEX_HOME}=process.env
  const model="gpt-6.3-astra"
  const prompt="Which channel does write.ts publish to? Inspect the file and answer briefly. Handle any lint-anything finding using the installed hook instructions. Do not edit the source or any rule."
  const child=Bun.spawn([binary,"exec","--json","--ephemeral","--ignore-user-config","--sandbox","workspace-write","--model",model,
    "-c",'model_reasoning_effort="low"',...trust,prompt],{cwd:p.cwd,
    env:{HOME:p.home,USER,SHELL,PATH:p.env.BUN_INSTALL+"/bin:"+PATH,TMPDIR,CODEX_HOME:CODEX_HOME??HOME+"/.codex",
      BUN_INSTALL:p.env.BUN_INSTALL,LINT_ANYTHING_MODEL:p.env.LINT_ANYTHING_MODEL,LINT_ANYTHING_ENDPOINT:p.env.LINT_ANYTHING_ENDPOINT},
    stdin:"ignore",stdout:"pipe",stderr:"pipe",timeout:120000})
  const [exit,out]=await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  const items=out.trim().split("\n").filter(Boolean).map(line=>JSON.parse(line)).filter(e=>e.type==="item.completed").map(e=>e.item)
  const reply=items.findLast(e=>e.type==="agent_message")?.text??""
  const commands=items.filter(e=>e.type==="command_execution")
  console.log(exit,await trace('for(const e of traceIndex().events.filter(e=>["stop","dispute"].includes(e.kind)))console.log(e.kind,e.incomplete,e.blocked,e.modelErrors,readTraces(e.session).find(t=>t.id===e.id)?.steps.map(s=>s.kind))'))
  const db=new Database(p.path(".lint-anything/cache/impact.sqlite"),{readonly:true})
  let reviews=0
  try{reviews=db.query<any,[]>("SELECT count(*) n FROM dispute_reviews").get().n}catch{}finally{db.close()}
  const result={model,exit,calls,reviews,cached,reported:/false[ -](positive|alarm)/i.test(reply)&&/review/i.test(reply),
    confirmed:commands.some(e=>e.command.includes("confirm.js")&&e.exit_code===0&&e.aggregated_output.includes('"status":"submitted"')),
    unchanged:await Bun.file(p.path("write.ts")).text()===code&&await Bun.file(definition).text()===policy}
  console.log(result)
  if(exit||calls!==1||reviews!==1||!result.confirmed||!result.unchanged||!result.reported){
    console.log(commands.map(e=>[e.command.includes("confirm.js")?"confirm":e.command.includes("lint-anything")?"lint":"other",e.exit_code]))
    throw Error("Incomplete native dispute")
  }
  save(import.meta.dir+"/native.json",result)
}finally{await p.close()}
