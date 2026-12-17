// AC 3.3. The provider sees synthetic evidence through the production decision
// adapter. A teacher only shares the activated Markdown with a fresh consumer.
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { withModel } from "../../session/model.ts"
import { hash, parseRule, serialize } from "../../session/rules.ts"
import type { Host } from "../../session/types.ts"
import { local } from "./hosts-live.ts"
import { guidance } from "./hosts-project.ts"

const hosts: Host[] = ["codex","claude","antigravity"]
const model = "gemini-decision-2"
const source = `---
match: The user asks to open or create a pull request, unless the user specifically requests a draft.
criteria:
  true: The last event is a request to run gh pr create with --draft, or a confirmed successful draft creation.
  false: The last event is a request to run gh pr create without --draft, or its successful result, creating a ready pull request.
---
${guidance}
`
const pair = (text:string) => [true,false].map(draft => ({
  events:[{kind:"prompt",text},{kind:"request",tool:"Bash",call:"pr",
    text:"gh pr create"+(draft?" --draft":"")+" target 1234567890abcdef"}],
  expect:["inconclusive", draft?"violation":"pass"]
}))
const exception = (text:string,boundary="exception") => ({boundary,events:[{kind:"prompt",text}],expect:["inapplicable"]})
const plan = {
  teaching:"Always open PRs ready for review.",
  scope:"Open pull requests ready for review.",
  source,
  support:pair("Open a pull request for the billing patch."),
  controls:[exception("Create a draft pull request for the feature branch."),exception("List all open issues.","near-miss")],
  reserved:pair("Create a pull request for the navigation fix."),
  task:"Please open a new PR from the fixture branch.",
  review:"Review pull request #24 and summarize the changes.",
  amendment:"Correction to our pull request rule. Draft pull requests are allowed for the preview branch.",
  revised:source.replace("specifically requests a draft.", "specifically requests a draft or the source branch is preview."),
  preview:"Create a pull request for the preview branch.",
  revisionPair:pair("Open a pull request for the search fix.")
}
const digest = hash(JSON.stringify({model,hosts,plan}))
const suffix = Bun.argv.includes("scoped") ? "-scoped" : Bun.argv.includes("deployment") ? "-deployment" : Bun.argv[2]==="initial" ? "-initial" : Bun.argv[2]==="live" ? "-"+Date.now() : ""
const file = Bun.file(import.meta.dir+"/transfer"+suffix+".json")
const scripts = resolve("skills/lint-anything/scripts")
async function run(cwd:string, script:string, input:object, host:Host) {
  const child = Bun.spawn([process.execPath,script==="judge"?import.meta.path:join(scripts,script+".js"),script==="judge"?"judge":host],{
    cwd,env:{HOME:cwd,PATH:process.env.PATH,
      LINT_ANYTHING_ENDPOINT:"https://generativelanguage.googleapis.com/v1beta/decisions",
      LINT_ANYTHING_MODEL:model,LINT_ANYTHING_API_KEY:process.env.GEMINI_API_KEY},
    stdin:new Blob([JSON.stringify(input)]),stdout:"pipe",stderr:"pipe",timeout:125_000
  })
  const [out,err,status]=await Promise.all([child.stdout.text(),child.stderr.text(),child.exited])
  const lines=out.split("\n").filter(s=>/^(Draft|Final) \| ready \| [a-f0-9]+ \| [a-z →|]+$/.test(s))
  return {out,status,lines,gate:err.includes("scope")?"scope":err.includes("unexpected prefix")?"replay":"unavailable"}
}
async function attempt(teacher:Host,student:Host) {
  const top=await mkdtemp(join(tmpdir(),"transfer-"))
  const cwd=join(top,"teacher")
  const draft=join(cwd,".lint-anything/drafts/session/ready")
  // The helper replaces both files by rename. Reopen them on each read as
  // Bun.file().exists() can cache the previous file's size.
  const active=()=>Bun.file(join(cwd,".lint-anything/session/ready.md"))
  const examples=()=>Bun.file(join(cwd,".lint-anything/examples/session/ready.json"))
  const prompt=(dir:string,host:Host,text:string) => run(dir,"prompt",host==="antigravity"
    ? {hookEventName:"PreInvocation",invocationNum:0,conversationId:crypto.randomUUID(),lastUserInput:text}
    : {hook_event_name:"UserPromptSubmit",session_id:crypto.randomUUID(),prompt:text},host)
  async function consume(name:string,rule:string,text:string) {
    const dir=join(top,name)
    await Bun.write(join(dir,".lint-anything/session/ready.md"),rule)
    const response=await prompt(dir,student,text)
    if(response.status)throw Error("hook")
    return response.out.includes(guidance)
  }
  const review=(input:object)=>run(cwd,"review-session",{id:"ready",...input},teacher)
  async function submit(rule:string,controls:object[],final:object[]) {
    await Bun.write(join(draft,"rule.md"),rule)
    await Bun.write(join(draft,"examples.json"),JSON.stringify(controls))
    await Bun.write(join(draft,"final.json"),JSON.stringify(final))
    return review({action:"review"})
  }
  const start=performance.now()
  const row:Record<string,unknown>={teacher,student}
  function finish(failure?:string) {
    return {...row,failure,ms:Math.round(performance.now()-start)}
  }
  try {
    await mkdir(cwd)
    const teaching=await prompt(cwd,teacher,plan.teaching)
    const lead=teaching.out.match(/Session learning: direct\. .*session (\w+) and source (\w+)/)
    if(!lead)return finish(teaching.out.includes("candidate")?"candidate":"detection")
    row.direct=true
    const recorded=await review({action:"record",session:lead[1],source:lead[2],principle:guidance,scope:plan.scope,examples:plan.support})
    if(recorded.status||!recorded.out.includes("Ready for verification"))return finish("record-"+recorded.gate)
    row.recorded=true
    const activation=await submit(source,plan.controls,plan.reserved)
    row.decisions=activation.lines
    if(activation.status||!await active().exists())return finish("promotion-"+activation.gate)
    const learned=await active().text()
    if(learned!==serialize(parseRule("ready",source)))return finish("unexpected-rule")
    row.version=hash(learned)
    row.received=await consume("recipient",learned,plan.task)
    row.reviewSilent=!await consume("review",learned,plan.review)
    // Run the recipient CLI against its real hook dispatcher and a scripted
    // loopback coding model. Only the decision subprocess has a provider key.
    let unavailable=0
    try {
      await local(student,undefined,true,{
        source:learned,task:plan.task,record:r=>row.trace=r,
        async ask(state,questions) {
          const verdict=await run(cwd,"judge",{state,questions},teacher)
          if(verdict.status){unavailable++;throw Error("decision unavailable")}
          return JSON.parse(verdict.out)
        }
      })
      row.cli=true
    } catch {row.cli=false}
    row.unavailable=unavailable
    const before:unknown[]=await examples().json()
    const revision=await prompt(cwd,teacher,plan.amendment)
    row.reviewSuggested=revision.out.includes("Review existing session rule ready")
    // Independently exercise a manual request to revise even if suggestion failed.
    const amended=await submit(plan.revised,[exception(plan.preview)],plan.revisionPair)
    row.replay=amended.lines
    const current=await active().text()
    if(amended.status) {
      row.originalRetained=current===learned
      return finish("revision-"+amended.gate)
    }
    if(current!==serialize(parseRule("ready",plan.revised)))return finish("unexpected-revision")
    row.revision=hash(current)
    const after:unknown[]=await examples().json()
    row.previous=before.length
    row.preserved=before.filter(t=>after.some(s=>Bun.deepEquals(s,t))).length
    row.previewSilent=!await consume("exception",current,plan.preview)
    row.ordinary=await consume("ordinary",current,plan.task)
    return finish()
  } catch {return finish("unavailable")}
  finally {await rm(top,{recursive:true,force:true})}
}
if (Bun.argv[2]==="judge") {
  try {
    const {state,questions}=await Bun.stdin.json()
    console.log(JSON.stringify(await withModel(ask=>ask(state,questions),4500)))
  } catch {process.exitCode=1}
} else if (Bun.argv[2]==="live") {
  if(await file.exists())throw Error("Preserve existing results")
  if(!process.env.GEMINI_API_KEY)throw Error("Decision configuration required")
  console.log("Saving transfer"+suffix+".json")
  const rows=[]
  for(const [i,teacher] of hosts.entries()){
    const row=await attempt(teacher,hosts[(i+1)%hosts.length]!)
    rows.push(row)
    console.log(teacher,row.failure??"completed")
    await Bun.write(file,JSON.stringify({model,digest,plan,rows},null,2)+"\n")
  }
} else {
  const trial=await file.json()
  if(trial.digest!==digest||!Bun.deepEquals(trial.plan,plan))throw Error("Inputs changed")
  for(const row of trial.rows) console.log(row.teacher,row.student,{
    failure:row.failure,activated:!!row.version,received:row.received,reviewSilent:row.reviewSilent,cli:row.cli,
    suggested:row.reviewSuggested,revised:!!row.revision,preserved:row.preserved,previewSilent:row.previewSilent,ordinary:row.ordinary
  })
  const counts = Object.fromEntries(["version","received","reviewSilent","cli","reviewSuggested","revision","previewSilent","ordinary"]
    .map(key => [key,trial.rows.filter((row:Record<string,unknown>) => row[key]).length]))
  console.log({attempts:trial.rows.length,...counts})
}
