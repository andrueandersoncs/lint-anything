// Measure actual model usage in the packed Codex hooks. Each observation runs
// as a separate process. The only experimental write is in a disposable home.
import assert from "node:assert/strict"
import { Database } from "bun:sqlite"
import { resolve } from "node:path"
import { project, pkg } from "../../hosts-project.ts"
import { review } from "../../contextual-fixture.ts"
import { cacheReport } from "../../../../timeline/trace-cache.ts"
import type { TraceEvent } from "../../../../timeline/trace-types.ts"
import type { ModelTrace } from "../../../../src/model-trace.ts"
import { hash, serialize } from "../../../../session/rules.ts"
import { digest } from "../client.ts"
import { isolated } from "./isolated.ts"
import { prompt } from "./plan.ts"
import { model, url } from "../../incremental-plan.ts"

const dir = import.meta.dir
const { variants, jobs } = await isolated(dir)
const tasks = jobs.filter(j=>j.arm==="prompt").map(j=>j.task)
const linked = (question:string) => "<send_user_message_question_reply>" +
  JSON.stringify([{question,answer:"Yes.",questionItemId:"one"}]) + "</send_user_message_question_reply>"
const trials = tasks.map(t=>({
  id:t.id, rules:variants.prompt, read:t.relevant, answer:t.answer, prompts:[prompt(t),prompt(t)],
  want:Array(2).fill(t.relevant ? "exp-diagnose" : "") as string[]
}))
const lookup = tasks.find(t=>t.id==="field")!
trials.push({...trials[0]!,id:"changed",prompts:[trials[0]!.prompts[0]!,prompt(lookup)],want:["exp-diagnose",""]})
trials.push({
  id:"agreement",rules:review,read:false,answer:"",prompts:[
    "Build a new report viewer. We have no guide yet.",
    linked("May I implement the proposed guide as written?"),
    linked("May I implement the new version of the proposed guide?"),
    linked("Would you prefer that I revise the proposal first?"),
    linked("Would you like me to explain why the previous import stopped after the first row?")
  ],want:["draft","implement","implement","edit",""]
})
type Trial = typeof trials[number]
const arms = ["prior","cold","warm"] as const
type Arm = typeof arms[number]
const signature = (t:Trial) => digest([t.prompts,t.want,t.rules.map(serialize),t.read,t.answer])

async function exercise(t:Trial, arm:Arm) {
  const p = await project("codex",undefined,undefined,arm==="prior" ? resolve(Bun.argv[3]!) : undefined)
  const session_id = "batch-"+t.id
  const trace = (code:string) => p.run([process.execPath,"--no-env-file","-e",
    `import {changeTrace,readTraces} from "./${pkg}/timeline/trace-store.ts";${code}`])
  try {
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    await p.setup()
    for(const r of t.rules) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
    const {hooks}=await Bun.file(p.path(".codex/hooks.json")).json()
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    // Only these synthetic hooks use the real primary decision endpoint.
    Object.assign(p.env,{HTTPS_PROXY:process.env.HTTPS_PROXY ?? "", LINT_ANYTHING_MODEL:model,
      LINT_ANYTHING_ENDPOINT:url,LINT_ANYTHING_API_KEY:process.env.LINT_ANYTHING_API_KEY})
    const times:number[]=[]
    const invoke=async(turn_id:string,hook_event_name:string,fields:object)=>{
      if(arm==="cold" && times.length) {
        const db=new Database(p.home+"/.cache/lint-anything/feedback/"+digestPath(p.cwd)+".sqlite",{create:false})
        try {
          const row=db.run("UPDATE live SET state=json_remove(state,'$.matches') WHERE id=?",[hash("codex:"+session_id)])
          assert.equal(row.changes,1)
        } finally {db.close()}
      }
      const command=hooks[hook_event_name][0].hooks[0].command
      const start=performance.now()
      const result=await p.run(["sh","-c",command],{session_id,turn_id,hook_event_name,...fields})
      times.push(Math.round(performance.now()-start))
      return result
    }
    for (const [i,text] of t.prompts.entries()) {
      const turn="turn-"+i
      const response=await invoke(turn,"UserPromptSubmit",{prompt:text})
      const expected=t.want[i]!
      for (const rule of t.rules.filter(r=>r.body))
        assert.equal(response.includes(rule.body),rule.id===expected,t.id+"/"+arm+"/"+i+"/"+rule.id)
      if(i===0 && t.answer) {
        if(t.read) {
          const tool={tool_name:"Bash",tool_use_id:"read",tool_input:{command:"cat README.md"}}
          await invoke(turn,"PreToolUse",tool)
          await invoke(turn,"PostToolUse",{...tool,tool_response:{exit_code:0},result:"Command exited with code 0."})
        }
        await invoke(turn,"Stop",{last_assistant_message:t.answer})
      }
    }
    const events=JSON.parse(await trace(`console.log(JSON.stringify(readTraces("${hash("codex:"+session_id)}")))`)) as TraceEvent[]
    assert.equal(events.length,times.length)
    const report=cacheReport(events)
    assert.equal(report.linked, report.reused)
    assert.equal(report.cached,0)
    const steps=events.map((e,i)=>{
      assert(e.graph?.length===t.rules.length && !e.skipped && !e.blocked && !e.incomplete && !e.unmetered, t.id+"/"+arm+"/"+e.kind)
      const matches=e.steps.filter(s=>s.kind==="model" && (s as unknown as ModelTrace).questions[0]?.instructions.startsWith("Match [")) as unknown as ModelTrace[]
      const calls=matches.flatMap(m=>m.providers.flatMap(p=>p.requests))
      const qs=matches.flatMap(m=>m.questions)
      for (const {instructions} of qs) {
        if (arm!=="prior") assert(!/parent path|Guidance under consideration/.test(instructions))
        if (instructions.startsWith("Match [exp-diagnose]")) assert.equal(instructions.includes("parent path"),arm==="prior")
      }
      return {kind:e.kind,sent:e.sent,decisions:hash(JSON.stringify(e.decisions?.map(d=>[d.id,d.applicable,d.verdict]))),
        asked:qs.length,reused:e.graph.filter(n=>n.source==="reused").map(n=>n.id),
        matchRequests:calls.length,matchTokens:calls.reduce((n,r)=>n+r.tokens!,0),
        requests:e.requests,tokens:e.tokens,ms:times[i]!}
    })
    return {signature:signature(t),steps,avoided:report.avoided,saved:report.tokens}
  } finally {await p.close()}
}
function digestPath(path:string) {
  return new Bun.CryptoHasher("sha256").update(path).digest("hex")
}

type Recordings = Record<string,Awaited<ReturnType<typeof exercise>>>
const live = Bun.argv[2]==="live"
const file= Bun.file(live ? Bun.argv[4]! : dir+"/cache.json")
const rows:Recordings=await file.exists()?await file.json():{}
if(live) {
  assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url &&
    process.env.LINT_ANYTHING_API_KEY && !process.env.LINT_ANYTHING_SECONDARY_MODEL)
  for (const [i,t] of trials.entries()) for(const arm of [...arms.slice(i%3),...arms.slice(0,i%3)]) {
    const id=t.id+"-"+arm
    if(rows[id])continue
    rows[id]=await exercise(t,arm)
    await Bun.write(file,JSON.stringify(rows,null,2)+"\n")
    console.log(id,rows[id]!.avoided,rows[id]!.saved)
  }
}
for (const t of trials) {
  const [prior,cold,warm] = arms.map(a=>rows[t.id+"-"+a]!)
  for (const r of [prior!,cold!,warm!]) {
    assert.equal(r.signature,signature(t))
    assert.deepEqual(r.steps.filter(s=>s.kind==="prompt").map(s=>s.sent.join(",")),t.want)
    assert.deepEqual(r.steps.map(s=>[s.kind,s.decisions,s.sent]),cold!.steps.map(s=>[s.kind,s.decisions,s.sent]))
  }
  assert(cold!.steps.every(s=>s.reused.length===0))
  for(const [i,s] of warm!.steps.entries()) assert.equal(s.asked+s.reused.length,cold!.steps[i]!.asked)
  if(t.id==="agreement"){
    assert(warm!.steps[2]!.reused.includes("implement"))
    assert(!warm!.steps[3]!.reused.includes("implement"))
    assert.equal(warm!.steps[3]!.sent.join(","),"edit")
  } else if(t.id==="changed") {
    assert.equal(warm!.avoided,0)
  } else {
    assert.equal(prior!.avoided,0)
    assert.equal(warm!.steps.at(-1)!.asked,0)
    assert.equal(warm!.avoided,cold!.steps.at(-1)!.matchRequests)
    assert(warm!.saved>0)
  }
  for(const field of ["matchRequests","matchTokens"] as const){
    const total=(r:typeof warm)=>r!.steps.reduce((n,s)=>n+s[field],0)
    assert.equal(total(cold)-total(warm),field==="matchRequests"?warm!.avoided:warm!.saved)
  }
}
for(const panel of [trials.slice(0,-2),trials.slice(-2),trials]) {
  for(const arm of arms){
    const steps=panel.flatMap(t=>rows[t.id+"-"+arm]!.steps)
    const totals = Object.fromEntries((["asked","matchRequests","matchTokens","requests","tokens","ms"] as const)
      .map(k=>[k,steps.reduce((n,s)=>n+s[k],0)]))
    console.log(panel.length,arm,{events:steps.length,reused:steps.flatMap(s=>s.reused).length,...totals})
  }
}
