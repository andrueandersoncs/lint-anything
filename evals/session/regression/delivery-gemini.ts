// One synthetic journey, two traversals of identical evidence. Record the
// cold calls once and require exact input fingerprints for offline reuse.
import { incomplete } from "../../../session/engine.ts"
import { assess } from "../../../session/assessment.ts"
import { advance, type State } from "../../../session/state.ts"
import { hash } from "../../../session/rules.ts"
import { withModel, type Ask } from "../../../session/model.ts"
import type { Rule, Event } from "../../../session/types.ts"
import { planSessionRequests } from "../../../src/decision-model.ts"

const prompt: Event = {kind:"prompt", text:"Report the status using a Markdown heading."}
const events: Event[] = [prompt,
  {kind:"request",tool:"Read",call:"r",text:"Read notes.md"},
  {kind:"result",tool:"Read",call:"r",text:"Read notes.md"},
  {kind:"stop",text:"Done."}, {kind:"stop",text:"## Status\nDone."},
  prompt, {kind:"stop",text:"## Status\nReady."}, prompt, {kind:"stop",text:"## Status\nComplete."},
  {kind:"prompt",text:"No heading this time. Reply in plain text only."}, {kind:"stop",text:"Done."}]
const rules: Rule[] = [
  {id:"heading",match:"The current user explicitly requests a Markdown heading.",matchWindow:"turn",
    evidence:["prompt"],checkEvidence:["stop"],enforce:{event:"stop"},body:"Include a Markdown heading in the response.",
    criteria:{true:"The reply lacks a Markdown heading.",false:"A heading line starts with # followed by a space or more # signs."}},
  {id:"read",match:"A tool has confirmed a successful file read.",evidence:["result"],enforce:{event:"stop"},
    body:"Report the file name after a successful read.",
    criteria:{true:"The final reply omits the file name.",false:"The final reply names the file."}}
]
const fixture = Bun.file(import.meta.dir+"/delivery-gemini.json")
const model = "gemini-decision-2"
const live = Bun.argv[2] === "live"
if (live && await fixture.exists()) throw Error("Preserve prior observations")
type Batch = {digest:string, scores:number[], requests:number}
const ledger:Batch[][] = live ? [] : await fixture.json()
async function run(reuse:boolean, provider?:Ask) {
  const state:State = {events:[],active:[],seen:[]}
  const matches = new Map<string,number>()
  const outcomes = []
  let requests = 0
  for (const [i,raw] of events.entries()) {
    const event = structuredClone(raw)
    const prior = state.events.slice()
    if (event.kind==="prompt" && incomplete(prior)) matches.clear()
    advance(state,event)
    const batches = ledger[i] ??= []
    const consumed = new Set<Batch>()
    const result = await assess({host:"codex",session:"demo",event,followUp:i===4},
      {session:"demo",revision:i+1,id:String(i),state,prior},rules,async (input,qs)=>{
        const digest = hash(JSON.stringify([model,input,qs]))
        const plan = planSessionRequests(input,qs,{model,format:"gemini"})
        if (plan.oversized.length) throw Error("Unexpected oversized request")
        if (provider) {
          const scores = await provider(input,qs)
          if (scores.some(v=>v===undefined)) throw Error("Missing response")
          batches.push({digest,scores:scores as number[],requests:plan.requests.length})
        }
        const b = batches.find(v=>v.digest===digest && !consumed.has(v))
        if (!b || b.requests!==plan.requests.length || b.scores.length!==qs.length) throw Error("Changed request at "+i)
        consumed.add(b)
        requests+=b.requests
        return b.scores
      },model,reuse ? {matches,model} : undefined)
    if (!reuse && consumed.size!==batches.length) throw Error("Unexpected unused decision")
    outcomes.push({decisions:result.decisions,reply:result.reply})
  }
  return {outcomes,requests}
}
const cold = live ? await withModel(ask=>{
  if (ask.model?.model!==model) throw Error("Expected Gemini Decision 2")
  return run(false,ask)
},60000) : await run(false)
if (live) await Bun.write(fixture, JSON.stringify(ledger)+"\n")
const warm = await run(true)
const same = Bun.deepEquals(cold.outcomes,warm.outcomes)
console.log({model,prefixes:events.length,same,plannedCold:cold.requests,plannedWarm:warm.requests,
  blocked:warm.outcomes.flatMap((o,i)=>o.reply.block?[i]:[]),
  corrected:warm.outcomes.flatMap((o,i)=>o.decisions.some(d=>d.resolves)?[i]:[])})
if (!same || cold.requests!==23 || warm.requests!==11 || !warm.outcomes[3]?.reply.block || warm.outcomes.some((o,i)=>i!==3 && o.reply.block) ||
    !warm.outcomes[4]?.decisions[0]?.resolves || warm.outcomes.slice(2,5).some(o=>o.decisions[1]?.verdict!=="inconclusive") ||
    warm.outcomes.at(-1)?.decisions[0]?.verdict!=="inapplicable") throw Error("Delivery check failed")
