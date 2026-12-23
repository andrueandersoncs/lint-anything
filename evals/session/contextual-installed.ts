// Exercise the local Codex prompt hook with synthetic prompts and the project's
// own rules. Only run explicitly, with a configured decision model.
import assert from "node:assert/strict"
import { cp, unlink } from "node:fs/promises"
import { join } from "node:path"
import { hash, loadRules } from "../../session/rules.ts"
import { pkg, project } from "./hosts-project.ts"

if (!Bun.argv.includes("--live")) throw Error("Pass --live to send the synthetic prompts and rules to the configured provider.")
const rules = await loadRules()
assert(rules.length && rules.every(r=>r.context))
// Install the archive built by bun pm pack. The development checkout does
// not install itself as a dependency. Only this isolated checkout records.
const fixture = await project("codex")
const {home,cwd} = fixture
const env:Record<string,string> = { PATH:process.env.PATH!, HOME:home }
for (const k of Object.keys(process.env)) {
  if (k.startsWith("LINT_ANYTHING_") || k==="GEMINI_API_KEY") env[k]=process.env[k]!
}

async function invoke(args:string[], input?:object) {
  const child=Bun.spawn(args,{cwd,env,stdout:"pipe",stderr:"ignore",stdin:input?Buffer.from(JSON.stringify(input)):"ignore"})
  const [result,status]=await Promise.all([child.stdout.text(),child.exited])
  assert.equal(status,0,"Failed to run "+args[0])
  return result
}
const trace=(code:string)=>invoke([process.execPath,"--no-env-file","-e",
  `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";${code}`])
const session_id="paired-approval-demo"
const ask=(turn_id:string,prompt:string)=>invoke([process.execPath,pkg+"/dist/scripts/prompt.js","codex"],
  {cwd,session_id,turn_id,hook_event_name:"UserPromptSubmit",prompt})
const yes=(question:string)=>"<send_user_message_question_reply>"+
  JSON.stringify([{question,answer:"Yes.",questionItemId:"one"}])+"</send_user_message_question_reply>"

try {
  await unlink(fixture.path(".lint-anything/session/ready.md"))
  for (const folder of ["session","learning"]) {
    await cp(".lint-anything/"+folder,join(cwd,".lint-anything",folder),{recursive:true})
  }
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const outputs=[
    await ask("first","Add a new CSV export feature to the dashboard. We haven't reviewed any documentation for it yet."),
    await ask("second",yes("Does the proposed guide describe the behavior you want? May I implement it?")),
    await ask("third",yes("Would you like me to explain why the previous import stopped after the first row?"))
  ]
  const session=hash("codex:"+session_id)
  const events=JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${session}")))`)) as {
    graph:unknown[], sent:string[], requests:number, incomplete?:boolean, modelErrors?:unknown[], skipped?:string
  }[]
  console.log(events.map(({sent,requests})=>({sent,requests})))
  assert.deepEqual(events.map(e=>e.sent.toSorted()),[
    ["execute-followup","feature-proposal"],
    ["dev-integration","dev-verify","execute-followup","feature-delivery"],
    []
  ])
  assert(events.every(e=>e.graph?.length===rules.length&&!e.incomplete&&!e.modelErrors?.length&&!e.skipped))
  assert.deepEqual(outputs.map(o=>o.includes("draft the public guide")),[true,false,false])
  assert.deepEqual(outputs.map(o=>o.includes("Turn the approved examples")),[false,true,false])
  assert.deepEqual(outputs.map(o=>o.includes("recursive context matching")),[false,true,false])
  assert.deepEqual(outputs.map(o=>o.includes("Verify implementation changes")),[false,true,false])
} finally {
  await fixture.close()
}
