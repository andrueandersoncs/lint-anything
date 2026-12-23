// Exercise installed prompt hooks on the same development graph as
// graph-batches.ts. A loopback server replays exact Gemini batches.
// Discovery is scripted separately and excluded from these measurements.
import assert from "node:assert/strict"
import { cp, unlink } from "node:fs/promises"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { hash } from "../../../session/rules.ts"
import { pkg, project } from "../hosts-project.ts"
import { model } from "../incremental-plan.ts"
import panel from "./peer-transfer.json"

const stored:Record<string,[number,number[]]> = await Bun.file(import.meta.dir+"/graph-batches.json").json()
for (const host of ["codex","claude","antigravity"] as const) {
  let requests=0, tokens=0, missing:string|undefined
  const p = await project(host,undefined,async (input,qs)=>{
    const plan = planSessionRequests(input,qs,{format:"gemini",model})
    const key = plan.requests.length===1 ? Bun.SHA256.hash(plan.requests[0]!.body,"hex") : ""
    const receipt = stored[key]
    if (receipt) {
      requests++
      tokens+=receipt[0]
      return receipt[1]
    }
    if (qs.some(q=>/^(Match|Guard|Compatible|Conflict) \[/.test(q.instructions)))
      missing = "No recorded batch for "+key
    return qs.map(()=>.01)
  })
  try {
    await unlink(p.path(".lint-anything/session/ready.md"))
    await cp(".lint-anything/session",p.path(".lint-anything/session"),{recursive:true})
    // Each session is used once. Evict only cached scores between its two
    // turns. The matched paths and disclosure history remain untouched.
    const clear = (session:string)=>p.run([process.execPath,"--no-env-file","-e",`
      import {withCache} from "./${pkg}/timeline/private-cache.ts"
      const id = await Bun.stdin.json()
      const count = withCache("write",db=>db.run(
        "UPDATE live SET state=json_remove(state,'$.matches') WHERE id=? AND json_extract(state,'$.matches') IS NOT NULL",[id]
      ).changes)
      if(count!==1) throw Error("Missing cache control")
    `],hash(host+":"+session))
    async function send(session:string,step:number,prompt:string) {
      requests=tokens=0
      const start = performance.now()
      const out = await p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/prompt.js",host],
        host==="antigravity" ? {hookEventName:"PreInvocation",conversationId:session,lastUserInput:prompt,
          invocationNum:0,initialNumSteps:step+1} :
          {session_id:session,turn_id:"turn-"+step,hook_event_name:"UserPromptSubmit",prompt})
      const ms = performance.now()-start
      if (missing) throw Error(missing)
      const reply = out ? JSON.parse(out) : {}
      const text = host==="antigravity" ? reply.injectSteps?.[0]?.systemMessage?.systemMessage :
        reply.hookSpecificOutput?.additionalContext
      return {requests,tokens,ms,text}
    }
    async function run(i:number,cold:boolean,changed:boolean) {
      const session = "trial-"+i+"-"+cold+"-"+changed
      const first = await send(session,0,panel[i]!.prompt)
      assert(first.requests>0)
      if (cold) await clear(session)
      const second = await send(session,1,panel[(i+Number(changed))%panel.length]!.prompt)
      return {first,second}
    }
    for (const changed of [false,true]) {
      let cold=0,warm=0,coldTokens=0,warmTokens=0,coldMs=0,warmMs=0
      for (const i of panel.keys()) {
        const one=await run(i,i%2===0,changed), two=await run(i,i%2===1,changed)
        const [a,b] = i%2===0 ? [one,two] : [two,one]
        assert.equal(a.first.text,b.first.text)
        assert.equal(a.second.text,b.second.text)
        assert(a.second.requests>0)
        assert.equal(b.second.requests,changed?a.second.requests:0)
        assert.equal(b.second.tokens,changed?a.second.tokens:0)
        cold+=a.second.requests
        warm+=b.second.requests
        coldTokens+=a.second.tokens
        warmTokens+=b.second.tokens
        coldMs+=a.second.ms
        warmMs+=b.second.ms
      }
      console.log({host,changed,pairs:panel.length,cold,warm,coldTokens,warmTokens,coldMs,warmMs})
    }
  } finally { await p.close() }
}
