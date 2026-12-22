// Matched comparisons of installed hooks. This is a synthetic host, a
// real package installation and an opt-in live Gemini Decisions endpoint.
import assert from "node:assert/strict"
import { configs, project } from "./hosts-project.ts"
import { cp, unlink } from "node:fs/promises"
import { hash, serialize, loadRules } from "../../session/rules.ts"
import { node } from "./contextual-fixture.ts"
import type { TraceEvent } from "../../timeline/trace-types.ts"
import type { ModelTrace } from "../../src/model-trace.ts"
import { cacheReport } from "../../timeline/trace-cache.ts"

const hosts = ["codex","claude","antigravity"] as const
type Host = typeof hosts[number]
const model = "gemini-decision-2"
const topics = ["installation","settings","backup","search","setup","export","import","editor","reports","themes","sharing","navigation"]
const draft = node("ready","The user asks for a draft of a guide.","prompt",[],"Draft the guide.")
draft.criteria = {true:"The reply explicitly refuses to draft the guide.",false:"The reply explicitly reports that the guide was drafted."}
const price = node("pricing","The user asks about pricing.","prompt")
const live = Bun.argv.includes("--live")
const pilot = Bun.argv.includes("--pilot")
const full = Bun.argv.includes("--project")
const size = pilot?1:topics.length
const path = Bun.argv.find(arg=>arg.startsWith("--out="))?.slice(6)
const file = Bun.file(path ?? import.meta.dir+(full?"/context-cost-project.json":"/context-cost-hooks.json"))
const graph = full && live ? await loadRules() : [draft,price]
const version = hash(JSON.stringify(graph.map(serialize)))
const from = (module:string)=>JSON.stringify(import.meta.dir+"/../../timeline/"+module+".ts")
async function setup(host:Host) {
  const p=await project(host)
  try {
    await p.setup()
    if (full) {
      // The project graph grows as new rules are verified. Require the
      // full tracked graph in the fixture without pinning an old node count.
      const tracked=(await Bun.$`git ls-files -z -- .lint-anything/session`.quiet()).text()
        .split("\0").filter(file=>file.endsWith(".md"))
      assert.deepEqual(graph.map(r=>".lint-anything/session/"+r.id+".md"),tracked)
      await unlink(p.path(".lint-anything/session/ready.md"))
      await cp(".lint-anything/session",p.path(".lint-anything/session"),{recursive:true})
    } else for(const rule of [draft,price]) await Bun.write(p.path(".lint-anything/session/"+rule.id+".md"),serialize(rule))
    const ag=host==="antigravity"
    const groups=(await Bun.file(p.path(configs[host])).json())[ag?"lint-anything":"hooks"]
    // Storage operations run in a separate process with a fresh home.
    const local=(code:string)=>p.run([process.execPath,"--no-env-file","-e",code])
    await local('import {changeTrace} from '+from("trace-store")+'; changeTrace({action:"capture",enabled:true,days:1})')
    async function measure(index:number,changed:boolean,reuse:boolean) {
      const session=[host,index,changed,reuse].join("-")
      const key=hash(host+":"+session)
      const task=full?"Fix the bug in the "+topics[index]+" parser and verify the change.":"Draft the "+topics[index]+" guide."
      const next=changed?"What is the price of the "+topics[index]+" plan?":task
      const response=full?"I fixed the "+topics[index]+" parser and ran bunx tsc --noEmit, the CLI and the executable regression. All three passed.":"I drafted the "+topics[index]+" guide and saved it in the docs folder."
      const transcriptPath=p.path("brain/"+session+"/.system_generated/logs/transcript_full.jsonl")
      if (ag) await Bun.write(transcriptPath,[
        {type:"USER_INPUT",source:"USER_EXPLICIT",status:"DONE",step_index:1,content:"<USER_REQUEST>\n"+task+"\n</USER_REQUEST>"},
        {type:"PLANNER_RESPONSE",source:"MODEL",status:"DONE",step_index:4,content:response}
      ].map(row=>JSON.stringify(row)).join("\n"))
      const elapsed:number[]=[], outputs:string[]=[]
      async function fire(name:string,fields:object,last=false) {
        const entry=groups[name][0]
        const cmd=(entry.hooks?.[0]??entry).command
        const input=ag ? {hookEventName:name,conversationId:session,lastUserInput:last?next:task,...fields} :
          {hook_event_name:name,session_id:session,turn_id:last?"second":"first",...fields}
        const env={...p.env,LINT_ANYTHING_MODEL:model,LINT_ANYTHING_ENDPOINT:process.env.LINT_ANYTHING_ENDPOINT!,
          LINT_ANYTHING_API_KEY:process.env.LINT_ANYTHING_API_KEY!,NO_PROXY:"127.0.0.1,localhost,generativelanguage.googleapis.com"}
        const start=performance.now()
        const child=Bun.spawn(["sh","-c",cmd],{cwd:p.cwd,env,timeout:30000,
          stdin:new Blob([JSON.stringify(input)]),stdout:"pipe",stderr:"ignore"})
        const [status,out]=await Promise.all([child.exited,child.stdout.text()])
        elapsed.push(Number((performance.now()-start).toFixed(3)))
        assert.equal(status,0)
        outputs.push(hash(out.trim()))
      }
      const send=ag?"PreInvocation":"UserPromptSubmit"
      await fire(send,{prompt:task,invocationNum:0,initialNumSteps:1})
      const tool=ag ? {toolCall:{name:"run_command",id:"check",args:{CommandLine:"pwd"}}} :
        {tool_name:"Bash",tool_use_id:"check",tool_input:{command:"pwd"}}
      await fire("PreToolUse",tool)
      await fire("PostToolUse",{...tool,tool_response:{exit_code:0},result:"Command exited with code 0."})
      await fire("Stop",{last_assistant_message:response,...ag&&{cwd:p.cwd,transcriptPath,fullyIdle:true,terminationReason:"NO_TOOL_CALL"}})
      // Clear only the two prompt scores before the second prompt in the
      // comparison. Leave graph state, previous decisions and all other
      // caches in place. Exclude this operation from both timings.
      const count=await local('import {withCache} from '+from("private-cache")+
        ';console.log(withCache("write",db=>{const key='+JSON.stringify(key)+
        '; const state=JSON.parse(db.query("SELECT state FROM live WHERE id=?").get(key).state);'+
        'const scores=state.matches.scores; const ids=Object.keys(scores).filter(id=>id.startsWith("p:"));'+
        (reuse?'':'for(const id of ids)delete scores[id];db.run("UPDATE live SET state=? WHERE id=?",[JSON.stringify(state),key]);')+
        'return ids.length}))')
      if (full) assert(Number(count)>0); else assert.equal(count,"2")
      await fire(send,{prompt:next,invocationNum:0,initialNumSteps:6},true)
      const records:TraceEvent[]=JSON.parse(await local('import {readTraces} from '+from("trace-store")+
        ';console.log(JSON.stringify(readTraces('+JSON.stringify(key)+')))'))
      assert.deepEqual(records.map(e=>e.kind),["prompt","request","result","stop","prompt"])
      const report=cacheReport(records)
      const steps=records.map((e,i)=>{
        assert(!e.unmetered && !e.incomplete && !e.modelRetries && !e.modelErrors?.length)
        const requests=e.steps.filter(s=>s.kind==="model").flatMap(s=>(s as unknown as ModelTrace).providers.flatMap(p=>{
          assert.equal(p.model,model)
          return p.requests.map(r=>{
            assert(r.tokens && r.attempts.length===1 && r.attempts[0]!.status===200)
            return {digest:r.digest,tokens:r.tokens,ms:r.attempts[0]!.ms}
          })
        }))
        assert.equal(requests.length,e.requests)
        assert.equal(requests.reduce((n,r)=>n+r.tokens,0),e.tokens)
        return {ms:elapsed[i]!,requests,output:outputs[i]!,
          decisionHash:full?hash(JSON.stringify(e.decisions)):undefined,
          decisions:full?e.decisions?.filter(d=>d.applicable!==false):e.decisions,
          blocked:e.blocked,sent:e.sent,
          retained:e.graph?.filter(m=>m.retained).length??0,reused:e.graph?.filter(m=>m.source==="reused").length??0}
      })
      return {index,host,reuse,changed,avoided:report.avoided,steps,...full&&{scores:Number(count)}}
    }
    return {measure,close:p.close}
  } catch(error) { await p.close();throw error }
}

export type Row=Awaited<ReturnType<Awaited<ReturnType<typeof setup>>["measure"]>>
const ledger:{version?:string;model:string;started:string;finished?:string;rows:Row[]} = live ?
  {version,model,started:new Date().toISOString(),rows:[]} : await file.json()
if (live) {
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,"https://generativelanguage.googleapis.com/v1beta/decisions")
  assert(process.env.LINT_ANYTHING_API_KEY)
  if(!pilot) assert(!await file.exists(),"Preserve previous observations")
  const fixtures=new Map<Host,Awaited<ReturnType<typeof setup>>>()
  try {
    for(const host of hosts) fixtures.set(host,await setup(host))
    for(let i=0;i<size;i++) {
      const changed=i%3===2
      for(let j=0;j<hosts.length;j++){
        const host=hosts[(i+j)%hosts.length]!
        const first=(i+j)%2===0
        for(const reuse of [first,!first]){
          const row=await fixtures.get(host)!.measure(i,changed,reuse)
          ledger.rows.push(row)
          console.log(host,i,reuse,row.avoided,row.steps.map(e=>e.requests.length),row.steps.at(-1)!.sent,
            row.steps.flatMap(e=>e.requests).reduce((n,r)=>n+r.tokens,0))
          if(!pilot) await Bun.write(file,JSON.stringify(ledger)+"\n")
        }
      }
    }
  } finally {for(const p of fixtures.values()) await p.close()}
  ledger.finished=new Date().toISOString()
  if(!pilot) await Bun.write(file,JSON.stringify(ledger)+"\n")
}
assert(ledger.finished && ledger.model===model)
assert.equal(ledger.rows.length,hosts.length*size*2)
if(full) assert(ledger.version)
const outcomes=(r:Row)=>r.steps.map(({decisions,decisionHash,output,sent,blocked})=>({decisions,decisionHash,output,sent,blocked}))
// Pair by host and task. Discovery runs concurrently with matching, so
// compare the multiset of actual provider inputs at each delivery.
function receipts(step:Row["steps"][number]) {
  return step.requests.map(r=>r.digest+"/"+r.tokens).sort()
}
for (const host of hosts) for(let i=0;i<size;i++){
  const rows=ledger.rows.filter(r=>r.host===host && r.index===i)
  assert.equal(rows.length,2)
  const old=rows.find(r=>!r.reuse)!,current=rows.find(r=>r.reuse)!
  assert.deepEqual(outcomes(old),outcomes(current))
  for(let j=0;j<5;j++){
    const remaining=receipts(old.steps[j]!)
    for(const request of receipts(current.steps[j]!)){
      const at=remaining.indexOf(request)
      assert(at>=0,"Unexpected provider input")
      remaining.splice(at,1)
    }
    assert.equal(remaining.length,j===4?current.avoided:0)
    const first=receipts(old.steps[0]!)
    for(const missing of remaining){
      const at=first.indexOf(missing)
      assert(at>=0,"Avoided request cannot be traced to the original prompt")
      first.splice(at,1)
    }
  }
  for(const r of rows) {
    const hit=r.reuse && !r.changed
    assert.equal(r.changed,i%3===2)
    if(full) {
      assert(hit ? r.avoided>0 : r.avoided===0)
      assert.equal(r.steps.at(-1)?.reused,hit?r.scores:0)
      assert(r.steps.every(s=>s.decisionHash))
      assert(r.steps[0]!.sent.includes("dev-verify"))
      assert.equal(r.steps[3]!.decisions?.find(d=>d.id==="dev-verify")?.verdict,"pass")
      if(hit) assert.deepEqual(r.steps.at(-1)!.sent,r.steps[0]!.sent)
      if(r.changed) assert(!r.steps.at(-1)!.sent.includes("dev-verify"))
      continue
    }
    assert.equal(r.avoided,hit?1:0)
    assert.equal(r.steps.at(-1)?.reused,hit?2:0)
    assert.deepEqual(r.steps[0]!.sent,["ready"])
    assert.deepEqual(r.steps.at(-1)!.sent,r.changed?[]:["ready"])
    assert.equal(r.steps[3]!.decisions?.[0]?.verdict,"pass")
  }
}
console.log("Verified installed hook comparisons",ledger.rows.length/2)
