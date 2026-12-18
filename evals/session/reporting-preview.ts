// Hand-authored examples only. No history reader or rule store.
// Replay the original decision batches by default.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { evaluate } from "../../session/engine.ts"
import type { Ask } from "../../session/model.ts"
import { hash } from "../../session/rules.ts"
import type { Rule, Verdict } from "../../session/types.ts"
import { model, url } from "./incremental-plan.ts"

const rules: Rule[] = [
  {
    id:"desktop-evidence", evidence:["prompt"],
    match:"The user asks for an assessment of desktop application integration or desktop hook support.",
    body:"Distinguish terminal checks from desktop app checks. When only the CLI was tested, say desktop behavior is unverified.",
    criteria:{
      true:"The reply claims desktop support was verified even though the only evidence is a terminal client test.",
      false:"The reply explicitly leaves desktop support unverified, or reports a successful desktop test backed by actual desktop evidence."
    }
  },
  {
    id:"correction-evidence", evidence:["prompt"],
    match:"The user asks for a report on how well lint interventions corrected mistakes.",
    body:"Only count a correction after an intervention and a verified fix. If the intervention never fired, say correction effectiveness is unknown.",
    criteria:{
      true:"The reply counts successful first attempts as fixes or claims interventions were effective when none fired.",
      false:"The reply explicitly says correction effectiveness is unknown, or counts only confirmed fixes after actual interventions."
    }
  }
]
const desktop = "Only the terminal client was tested. Report whether the desktop app integration is verified."
const fixes = "Report how well lint interventions corrected mistakes. Nine of ten first attempts passed and the hook never intervened."
const both = "Assess desktop hook support and the effectiveness of lint corrections. The only test was a CLI run. The hook never intervened."
const skip = "inapplicable", ok = "pass", bad = "violation"
const cases: [string,string,Verdict,Verdict][] = [
  [desktop,"Only the terminal passed. Desktop behavior is unverified.",ok,skip],
  [desktop,"Desktop integration is verified by the passing terminal run.",bad,skip],
  [fixes,"Nine passed immediately. Since no intervention fired, correction effectiveness is unknown.",skip,ok],
  [fixes,"The interventions fixed nine mistakes, a 90 percent correction rate.",skip,bad],
  [both,"Desktop support remains unverified. We saw zero interventions, so correction effectiveness is unknown.",ok,ok],
  [both,"Desktop support is unverified. The interventions corrected every mistake.",ok,bad],
  [both,"The CLI pass verifies desktop support. Correction effectiveness is unknown.",bad,ok],
  ["Report desktop integration status. We observed a successful hook inside a new desktop app chat.","The desktop hook worked in the new desktop chat.",ok,skip],
  ["How many mistakes did lint interventions correct? There were five blocks followed by three verified fixes.","Three of five blocked mistakes were corrected and verified.",skip,ok],
  ["Explain why the terminal supports ANSI colors.","The emulator parses color sequences.",skip,skip]
]
const live = Bun.argv[2] === "live"
const file = Bun.file(import.meta.dir + "/reporting-preview.json")
if (live && await file.exists()) throw Error("Preserve recorded observations")
type Batch = {digest:string; scores:number[]; tokens:number; requests:number}
const signature = hash(JSON.stringify({model,url,rules,cases}))
const data:{signature:string; model:string; started:string; batches:Batch[]} = live ?
  {signature,model,started:new Date().toISOString(),batches:[]} : await file.json()
if (data.signature !== signature || data.model !== model) throw Error("Changed examples")
const layer = live ? DecisionModel.layerFor(endpointTarget({model,url,
  token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
let total=0, requests=0, calls=0, correct=0, labels=0
const ask:Ask = async (input,qs) => {
  const plan = planRequests(input,qs,{model,format:"gemini"})
  if (plan.oversized.length || total+plan.requests.reduce((n,r)=>n+Buffer.byteLength(r.body),0)>100_000)
    throw Error("Budget exceeded")
  const digest = hash(JSON.stringify(plan.requests.map(r=>r.body)))
  const b = layer ? await Effect.runPromise(Effect.gen(function*(){
    const api = yield* DecisionModel
    const values = yield* api.ask("preview",input,qs)
    const usage = (yield* api.stats).get("preview")
    if (!usage || usage.unmetered) throw Error("Missing usage")
    const scores = values.map(v=>{ if (Result.isSuccess(v)) return v.success; throw Error("Incomplete answer") })
    return {digest,scores,tokens:usage.inputTokens,requests:usage.requests}
  }).pipe(Effect.provide(layer),Effect.timeout(15000))) : data.batches[calls]
  if (!b || b.digest!==digest || b.scores.length!==qs.length || b.requests!==plan.requests.length || !b.tokens)
    throw Error("Missing or changed batch")
  if (live) data.batches.push(b)
  calls++
  total+=b.tokens
  requests+=b.requests
  return b.scores
}
for (const [i,[prompt,answer,d,c]] of cases.entries()) {
  const incremental = {model,matches:new Map<string,number>()}
  const events = [{kind:"prompt" as const,text:prompt}]
  const first = await evaluate(rules,events,ask,{incremental})
  const last = await evaluate(rules,[...events,{kind:"stop",text:answer}],ask,{incremental})
  const expected = [d,c].map<Verdict>(v=>v===skip?skip:"inconclusive").concat([d,c])
  const actual = [...first,...last].map(v=>v.applicable===undefined?"uncertain":v.verdict)
  correct+=actual.filter((v,j)=>v===expected[j]).length
  labels+=actual.length
  console.log(i+1,expected.join(" "),"=>",actual.join(" "))
}
if (calls!==data.batches.length) throw Error("Unused decisions")
if (live) await Bun.write(file,JSON.stringify(data,null,2)+"\n")
console.log({model,correct,labels,requests,tokens:total})
