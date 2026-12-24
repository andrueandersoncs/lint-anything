// Measure cache reuse in the packed Codex hooks. Each observation runs
// as a separate process. The only experimental write is in a disposable home.
import assert from "node:assert/strict"
import { Database } from "bun:sqlite"
import { installed, linked, log, matchCalls } from "./fixture.ts"
import { review } from "../../contextual-fixture.ts"
import { cacheReport } from "../../../../timeline/trace-cache.ts"
import { hash, serialize } from "../../../../session/rules.ts"
import { digest } from "../client.ts"
import { isolated } from "./isolated.ts"
import { prompt } from "./plan.ts"


const dir = import.meta.dir
const { variants, jobs } = await isolated(dir)
const tasks = jobs.filter(j=>j.arm==="prompt").map(j=>j.task)
const offers = [
  "May I implement the proposed guide as written?",
  "May I implement the new version of the proposed guide?",
  "Would you prefer that I revise the proposal first?",
  "Would you like me to explain why the previous import stopped after the first row?"
]
const trials = tasks.map(t=>({
  id:t.id, rules:variants.prompt, read:t.relevant, answer:t.answer, prompts:[prompt(t),prompt(t)],
  want:Array(2).fill(t.relevant ? "exp-diagnose" : "") as string[]
}))
const lookup = tasks.find(t=>t.id==="field")!
trials.push({...trials[0]!,id:"changed",prompts:[trials[0]!.prompts[0]!,prompt(lookup)],want:["exp-diagnose",""]})
trials.push({
  id:"agreement",rules:review,read:false,answer:"",prompts:[
    "Build a new report viewer. We have no guide yet.",
    ...offers.map(linked)
  ],want:["draft","implement","implement","edit",""]
})
type Trial = typeof trials[number]
const arms = ["prior","cold","warm"] as const
const signature = (t:Trial) => digest([t.prompts,t.want,t.rules.map(serialize),t.read,t.answer])

const labels:[string,string[]][] = [
  [variants.prompt[0]!.match,tasks.filter(t=>t.relevant || t===lookup).map(prompt)],
  [variants.prompt[1]!.match,tasks.filter(t=>t.relevant).map(prompt)],
  [variants.prompt[1]!.criteria!.false,tasks.filter(t=>t.relevant).map(t=>t.answer)],
  ["The user requests a new report viewer.",[trials.at(-1)!.prompts[0]!]],
  ["The user says there is no guide yet.",[trials.at(-1)!.prompts[0]!]],
  ["The agent asks for approval to implement the proposed guide.",offers.slice(0,2)],
  ["The agent asks whether to edit or revise the draft before proceeding.",[offers[2]!]],
  ["The user agrees.",["Yes."]],
  [review.find(r=>r.criteria)!.criteria!.false,offers]
]
async function exercise(t:Trial, arm:"cold"|"warm") {
  const p = await installed(t.rules,labels)
  const session_id = "batch-"+t.id
  try {
    const times:number[]=[]
    const invoke=async(turn:number,hook_event_name:string,fields:object)=>{
      if(arm==="cold" && times.length) {
        const db=new Database(p.home+"/.cache/lint-anything/feedback/"+digestPath(p.cwd)+".sqlite",{create:false})
        try {
          // Remove only prompt match scores. The same snapshot also holds
          // guard and learning answers, which must stay warm in both arms.
          const row=db.run(`UPDATE live SET state=json_set(state,'$.matches.scores',
            (SELECT json_group_object(key,value) FROM json_each(state,'$.matches.scores')
             WHERE key NOT LIKE 'p:%')) WHERE id=?`,[hash("codex:"+session_id)])
          assert.equal(row.changes,1)
        } finally {db.close()}
      }
      const start=performance.now()
      const result=await p.invoke(session_id,turn,hook_event_name,fields)
      times.push(Math.round(performance.now()-start))
      return result
    }
    for (const [i,text] of t.prompts.entries()) {
      const turn=i
      // An answer never supplies the proposal. Deliver each Stop first.
      if (t.id==="agreement" && i>0) await invoke(i-1,"Stop",{last_assistant_message:offers[i-1]!})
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
    const events=await p.read(session_id,arm)
    assert.equal(events.length,times.length)
    const report=cacheReport(events)
    assert.equal(report.linked,report.reused)
    assert.equal(report.cached,0)
    assert.equal(report.embeddedLabels,0)
    const steps=events.map((e,i)=>{
      assert(e.graph?.length===t.rules.length,t.id+"/"+arm+"/"+e.kind)
      const matches=matchCalls(e)
      const calls=matches.flatMap(m=>m.providers.flatMap(p=>p.requests))
      return {kind:e.kind,sent:e.sent,decisions:e.decisions?.map(d=>[d.id,d.applicable,d.verdict]),
        asked:matches.flatMap(m=>m.questions).length,reused:e.graph.filter(n=>n.source==="reused").map(n=>n.id),
        matchRequests:calls.length,matchBytes:calls.reduce((n,r)=>n+r.bytes,0),
        requests:e.requests,ms:times[i]!}
    })
    assert.equal(report.calls.match,steps.reduce((n,s)=>n+s.matchRequests,0))
    return {steps,avoided:report.avoided}
  } finally {await p.close()}
}
function digestPath(path:string) {
  return new Bun.CryptoHasher("sha256").update(path).digest("hex")
}

// Keep historical token accounting separate from the current offline fixture.
type Recorded = {signature:string,avoided:number,saved:number,steps:{
  kind:string, sent:string[],decisions:string,asked:number,reused:string[],matchRequests:number,
  matchTokens:number,requests:number,tokens:number,ms:number
}[]}
const rows:Record<string,Recorded>=await Bun.file(dir+"/cache.json").json()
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
if (Bun.argv.includes("--historical")) for(const panel of [trials.slice(0,-2),trials.slice(-2),trials]) {
  for(const arm of arms){
    const steps=panel.flatMap(t=>rows[t.id+"-"+arm]!.steps)
    const totals = Object.fromEntries((["asked","matchRequests","matchTokens","requests","tokens","ms"] as const)
      .map(k=>[k,steps.reduce((n,s)=>n+s[k],0)]))
    log(panel.length,arm,{events:steps.length,reused:steps.flatMap(s=>s.reused).length,...totals})
  }
}

if (!Bun.argv.includes("--historical")) {
  const totals = []
  for (const t of trials) {
    const cold = await exercise(t,"cold"), warm = await exercise(t,"warm")
    const outcomes = ({steps}:typeof warm)=>steps.map(s=>[s.kind,s.sent,s.decisions])
    assert.deepEqual(outcomes(warm),outcomes(cold),t.id)
    assert(cold.steps.every(s=>s.reused.length===0))
    for (const [i,s] of warm.steps.entries()) assert.equal(s.asked+s.reused.length,cold.steps[i]!.asked,t.id)
    const count = ({steps}:typeof warm)=>steps.reduce((n,s)=>n+s.matchRequests,0)
    assert.equal(count(cold)-count(warm),warm.avoided,t.id)
    const other = ({steps}:typeof warm)=>steps.map(s=>s.requests-s.matchRequests)
    assert.deepEqual(other(warm),other(cold),t.id)
    if (t.id==="changed") assert.equal(warm.avoided,0)
    else if (t.id==="agreement") {
      const results=warm.steps.filter(s=>s.kind==="prompt")
      assert(results[2]!.reused.includes("implement"))
      assert(!results[3]!.reused.includes("implement"))
      assert.deepEqual(results[3]!.sent,["edit"])
    } else {
      assert.equal(warm.steps.at(-1)!.asked,0,t.id)
      assert.equal(warm.avoided,cold.steps.at(-1)!.matchRequests)
      assert(warm.avoided>0,t.id)
    }
    for (const [arm,{steps}] of [["cold",cold],["warm",warm]] as const)
      totals.push({arm,steps})
  }
  for (const arm of ["cold","warm"]) {
    const steps=totals.filter(t=>t.arm===arm).flatMap(t=>t.steps)
    const usage = Object.fromEntries((["asked","matchRequests","matchBytes","requests","ms"] as const)
      .map(k=>[k,steps.reduce((n,s)=>n+s[k],0)]))
    log("Loopback",arm,{events:steps.length,reused:steps.flatMap(s=>s.reused).length,...usage})
  }
}
