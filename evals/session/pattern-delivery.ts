// Pre-labeled synthetic prompts. Score missing and extra effects separately.
// The starting deliveries were recorded on 8f47008 with the same 16k limit.
import assert from "node:assert/strict"
import { files } from "../../package.json"
import { assess, header } from "../../session/assessment.ts"
import { withCompatibility } from "../../session/compatibility.ts"
import { respond } from "../../session/hosts.ts"
import { reviewEvidence } from "../../session/model.ts"
import { loadRules } from "../../session/rules.ts"
import type { Host } from "../../session/types.ts"
import { model } from "./incremental-plan.ts"
import { live, recorded } from "./authoring-tree/decision.ts"
import cases from "./pattern-examples.json"
import { replayBeforeScenarios } from "./recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const rules = (await loadRules()).filter(r=>files.includes(".lint-anything/session/"+r.id+".md"))
const ask = withCompatibility(reviewEvidence(await recorded("../pattern-delivery")),model,new Map())
async function delivery(host:Host, session:string, text:string) {
  const event = {kind:"prompt",text} as const
  const state = {events:[event],active:[],seen:[]}
  const hook = {host,session,event}
  const {reply,observations} = await assess(hook,{session,id:session,state,prior:[],revision:1,live:true,
    learningGraph:new Map()},rules,ask,model,{model,matches:new Map()})
  const ids = observations.filter(o=>o.disclosed).map(o=>o.rule)
  const response = respond(hook,reply) as {
    injectSteps?: {systemMessage?:{systemMessage?:string}}[]
    hookSpecificOutput?: {additionalContext?:string}
  } | undefined
  const textSent = host==="antigravity" ? response?.injectSteps?.[0]?.systemMessage?.systemMessage :
    response?.hookSpecificOutput?.additionalContext
  assert.equal(textSent,ids.length ? header+ids.map(id=>rules.find(r=>r.id===id)!.body).join("\n") : undefined)
  return ids
}
for (const group of [false,true]) {
  const rows = cases.filter(t=>t.id.startsWith("hold-")===group)
  const totals = {prompts:rows.length,required:0,priorHits:0,hits:0,priorExtras:0,extras:0}
  for (const {id,prompt,required,optional,previous} of rows) {
    const sent = await delivery("codex",id,prompt)
    for (const host of ["claude","antigravity"] as const)
      assert.deepEqual(await delivery(host,id,prompt),sent,id)
    const misses = required.filter(k=>!sent.includes(k))
    const extra = (ids:string[])=>ids.filter(k=>!required.includes(k) && !optional.includes(k))
    if (misses.length || extra(sent).length) console.log(id,{misses,extra:extra(sent)})
    assert(misses.every(k=>!previous.includes(k)) && extra(sent).every(k=>previous.includes(k)),id)
    totals.required += required.length
    totals.priorHits += required.filter(k=>previous.includes(k)).length
    totals.hits += required.length-misses.length
    totals.priorExtras += extra(previous).length
    totals.extras += extra(sent).length
  }
  console.log(totals)
  assert(totals.extras<totals.priorExtras)
  if (!group) assert(totals.hits>totals.priorHits)
}
