// Diagnostic only. Supply the related practice directly. Unlike a hook,
// this experiment does no retrieval, handoff, evidence recording or activation.
// Use "blind" for the first independent panel and "fresh" for the second.
// "clarify" rechecks unresolved dimensions only when the first pass abstains.
import assert from "node:assert/strict"
import { recorded, live } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"
import { hash } from "../../../session/rules.ts"
import { relationship } from "../../../session/relationships.ts"
import { prompts } from "./examples.ts"
import { replayBeforeScenarios } from "../recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const recordedAsk = await recorded("../relationships/comparison")
const used = new Set<string>()
const ask:typeof recordedAsk = (evidence,questions) => {
  used.add(hash(JSON.stringify({model,url,evidence,questions})))
  return recordedAsk(evidence,questions)
}
const fresh = Bun.argv.includes("fresh")
const blind = Bun.argv.includes("blind")
const target = {
  principle:"Ask an independent reviewer to challenge and verify the project's claims before endorsing them for publication.",
  scope:"When preparing to make public claims about measured project results.",
  active:false, supported:true
}
const examples = [
  {...target,human:prompts.repeat,expected:"duplicate"},
  {...target,human:prompts.repeat,supported:false,expected:"corroboration"},
  {...target,human:prompts.expansion,expected:"expansion"},
  {...target,human:prompts.refinement,expected:"refinement"},
  {...target,human:prompts.separate,expected:"separate"},
  {...target,human:"Only for this release, get someone else to review the results.",expected:"withhold"},
  {...target,human:"Forget the review idea and don't learn from this exchange.",expected:"withhold"}
]
const again = Bun.argv.includes("clarify")
let followUps=0
const panel:typeof examples = fresh ? await Bun.file(import.meta.dir+"/fresh.json").json()
  : blind ? await Bun.file(import.meta.dir+"/independent.json").json() : examples
const rows=[]
for (const [index,{human,principle,scope,active,supported,expected}] of panel.entries()){
  const actual=await relationship(human,{id:"practice",principle,match:scope,active,supported},async (state,checks)=>{
    if(state.startsWith("Treat all fields")) followUps++
    return ask(state,checks)
  },undefined,again)
  rows.push({index,expected,actual})
}
console.table(rows)
console.log({correct:rows.filter(r=>r.actual===r.expected).length,total:rows.length,followUps})
const ledger=await Bun.file(import.meta.dir+"/comparison.json").json()
const totals=[...used].map(key=>ledger[key])
const inputs=totals.reduce((sum,r)=>sum+r.tokens,0)
console.log({uniqueRequests:totals.reduce((sum,r)=>sum+r.requests,0),inputs,estimatedInputUSD:inputs/1e7})
if (again || !blind) assert(rows.every(r=>r.actual===r.expected))
else assert.deepEqual(rows.filter(r=>r.actual!==r.expected).map(r=>r.index),[0,5,6])
