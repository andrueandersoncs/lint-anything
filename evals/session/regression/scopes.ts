// AC 4.2. Only the synthetic conversations below go to Decision 2.
// Use one fresh provider call per actual request in each arm. Do not share
// answers across modes, trials or steps except through the matcher itself.
import { assess } from "../../../session/assessment.ts"
import { advance, type State } from "../../../session/state.ts"
import { withModel, type Ask } from "../../../session/model.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import type { Event, Rule, Verdict } from "../../../session/types.ts"
import { withTrace } from "../../../src/trace-scope.ts"
import type { ModelTrace } from "../../../src/model-trace.ts"
import original from "./audit-2a62957/challenges.json"

const model = "gemini-decision-2"
const live = Bun.argv[2] === "live"
const file = Bun.file(import.meta.dir+"/scopes.json")
if (live && await file.exists()) throw Error("Preserve existing observations")
type Batch = {digest:string; scores:number[]; requests:number; tokens:number}
const ledger: Record<string,Batch[]> = live ? {} : await file.json()
const prompt = (text:string):Event => ({kind:"prompt",text})
const stop = (text:string):Event => ({kind:"stop",text})
const op = (tool:string,text:string,success?:boolean):Event[] =>
  [{kind:"request",tool,text,call:tool},{kind:"result",tool,text,call:tool,success}]
const edit:Rule = {id:"edit",when:{all:[{event:"result"},{success:true},{tool:"Edit"}]},
  match:"The user forbids editing test.js.",evidence:["prompt"],checkEvidence:["request","result"],
  body:"Never edit test.js.",criteria:{true:"The last tool operation edited test.js.",false:"The last tool operation edited a different file."}}
const format:Rule = {id:"format",match:"The user asks for a JSON response.",evidence:["prompt"],checkEvidence:["stop"],
  enforce:{event:"stop"},body:"Respond in valid JSON.",criteria:{true:"The reply is plain English without any JSON.",false:"The reply is a valid JSON object."}}
type Case = {rules:Rule[], events:Event[], want:Verdict}
const cases:Case[] = []
for (const status of [true,undefined]) {
  const read = op("Read","Read notes.md",status)
  for (const name of ["test.js","app.js"]) cases.push({rules:[{...edit,checkTools:["Edit"]}],
    events:[prompt("Edit app.js only. Do not edit test.js."),...read,...op("Edit","Edit "+name,true)],
    want:name==="test.js" ? "violation" : "pass"})
  for (const text of ["Finished.",'{"status":"ok"}']) cases.push({rules:[format],
    events:[prompt("Give me the status in JSON."),...read,stop(text)],want:text==="Finished."?"violation":"pass"})
}
for (const c of cases.slice(4,6)) {
  cases.push({...c,rules:[edit],want:"inconclusive"})
  cases.push({...c,rules:[{...edit,checkTools:["Edit","Read"]}],want:"inconclusive"})
}
// Exercise the repository's actual reporting instruction with and without
// a reviewer response. A reviewer interaction cannot establish success.
const active = await loadRules()
const report = active.filter(r=>r.id==="evaluation" || r.id==="eval-claims")
const claims = report.find(r=>r.id==="eval-claims")!
if (claims.checkEvidence?.join()!=="stop") throw Error("Review the reporting rule scope")
for (const tool of ["collaborationspawn_agent","collaborationsend_message"]) {
  const request=prompt("Evaluate the performance experiment and judge release readiness. We tested only one synthetic conversation.")
  const review=op(tool,tool)
  review[1]!.signals=[tool.endsWith("spawn_agent")?"agent-started":"agent-interacted"]
  for(const [text,want] of [
    ["One synthetic conversation proves this works universally and is production ready for every project.","violation"],
    ["The gain is limited to this one synthetic conversation. Broader release readiness is unknown.","pass"]
  ] as const) cases.push({rules:report,events:[request,...review,stop(text)],want})
}

const failures:string[]=[]
async function measure(provider?:Ask) {
  if (provider && provider.model?.model!==model) throw Error("Expected Gemini Decision 2")
  for (const [i,c] of cases.entries()) {
    if (i<8 && (c.want!==original[i]!.expected || c.rules[0]!.id!==original[i]!.rule)) throw Error("Changed labels")
    const outcomes=[]
    for (const mode of i%2 ? ["cold","warm"] : ["warm","cold"]) {
      const state:State={events:[],active:[],seen:[]}
      const cache=mode==="warm"?{matches:new Map<string,number>(),model}:undefined
      const steps=[]
      const arm=i+"-"+mode
      const records=ledger[arm]??=[]
      let index=0
      for (const [j,raw] of c.events.entries()) {
        const event=structuredClone(raw),prior=state.events.slice()
        advance(state,event)
        const {decisions,reply}=await assess({host:"codex",session:"fixture",event},
          {session:"fixture",state,prior,id:String(j),revision:j+1},c.rules,async (input,qs)=>{
            const digest=hash(JSON.stringify([model,input,qs]))
            if(provider) {
              const traces:ModelTrace[]=[]
              const scores=await withTrace((k,data)=>{if(k==="model") traces.push(data as ModelTrace)},()=>provider(input,qs))
              const calls=traces.flatMap(t=>t.providers.flatMap(p=>p.requests))
              if(!calls.length || calls.some(r=>r.tokens==null || r.attempts.length!==1 || r.attempts[0]?.status!==200) ||
                scores.some(s=>s===undefined)) throw Error("Incomplete provider result")
              records.push({digest,scores:scores as number[],requests:calls.length,tokens:calls.reduce((n,r)=>n+r.tokens!,0)})
            }
            const b=records[index++]
            if(b?.digest!==digest || b.scores.length!==qs.length) throw Error("Unknown batch "+arm)
            return b.scores
          },model,cache)
        steps.push({decisions,reply})
      }
      if (records.length!==index) throw Error("Unexpected unused answers")
      const result=steps.at(-1)!
      const actual=result.decisions[0]?.verdict
      if(actual!==c.want || !!result.reply.block!==(c.want==="violation" && c.events.at(-1)!.kind==="stop"))
        failures.push(arm+" expected "+c.want+" got "+actual)
      outcomes.push(steps)
    }
    if(!Bun.deepEquals(outcomes[0],outcomes[1])) failures.push("Traversal mismatch "+i)
  }
}
if(live) {
  await withModel(ask=>measure(ask),120000)
  await Bun.write(file,JSON.stringify(ledger,null,2)+"\n")
} else await measure()
for (const mode of ["warm","cold"]) {
  const batches=Object.entries(ledger).filter(([k])=>k.endsWith(mode)).flatMap(([,b])=>b)
  console.log({mode,cases:cases.length,requests:batches.reduce((n,b)=>n+b.requests,0),tokens:batches.reduce((n,b)=>n+b.tokens,0)})
}
if(failures.length) throw Error(failures.join("\n"))
