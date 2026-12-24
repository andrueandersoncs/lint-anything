// Exercise the local Codex prompt hook with synthetic prompts and the project's
// own rules. Only run explicitly, with a configured decision model.
import assert from "node:assert/strict"
import { cp, unlink } from "node:fs/promises"
import { join } from "node:path"
import { hash, loadRules } from "../../session/rules.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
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
async function exchange(turn_id:string, next:string, question:string) {
  await invoke([process.execPath,pkg+"/dist/scripts/stop.js","codex"],
    {cwd,session_id,turn_id,hook_event_name:"Stop",last_assistant_message:question})
  const prompt="<send_user_message_question_reply>"+
    JSON.stringify([{question,answer:"Yes.",questionItemId:"one"}])+"</send_user_message_question_reply>"
  return ask(next,prompt)
}

try {
  await unlink(fixture.path(".lint-anything/session/ready.md"))
  for (const folder of ["session","learning"]) {
    await cp(".lint-anything/"+folder,join(cwd,".lint-anything",folder),{recursive:true})
  }
  await trace('changeTrace({action:"capture",enabled:true,days:1})')
  const outputs=[
    await ask("first","Add a new CSV export feature to the dashboard. We haven't reviewed any documentation for it yet."),
    await exchange("first","second","Does the proposed guide describe the behavior you want? May I implement it?"),
    await exchange("second","third","Would you like me to explain why the previous import stopped after the first row?")
  ]
  const session=hash("codex:"+session_id)
  const events:TraceEvent[]=JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${session}")))`))
  console.log(events.map(({kind,sent,requests})=>({kind,sent,requests})))
  assert.deepEqual(events.map(e=>e.kind),["prompt","stop","prompt","stop","prompt"])
  const parents=events.map(e=>e.graph?.find(n=>n.id==="feature-question"))
  assert.equal(parents[1]?.applicable,true)
  assert.equal(parents[2]?.source,"inherited")
  assert.equal(parents[3]?.applicable,false)
  assert(parents.every((node,i)=>events[i]!.kind==="stop" || node?.source==="pruned" || node?.source==="inherited"))
  assert.deepEqual(events.map(e=>e.sent.toSorted()),[
    ["execute-followup","feature-proposal"],
    [],
    ["dev-integration","dev-verify","execute-followup","feature-delivery"],
    [],
    []
  ])
  assert(events.every(e=>e.graph?.length===rules.length&&!e.incomplete&&!e.modelErrors?.length&&!e.skipped))
  const received = outputs.map(o=>o.trim() ? JSON.parse(o).hookSpecificOutput?.additionalContext ?? "" : "")
  for (const [id,expected] of Object.entries({
    "feature-proposal": [true,false,false],
    "feature-delivery": [false,true,false],
    "dev-integration": [false,true,false],
    "dev-verify": [false,true,false],
    "execute-followup": [true,true,false]
  })) {
    const body = rules.find(r=>r.id===id)?.body.trim()
    assert(body,id)
    assert.deepEqual(received.map(text=>text.includes(body)),expected,id)
  }
} finally {
  await fixture.close()
}
