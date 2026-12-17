// The only provider path is the explicit Google adapter. Reuse exact ordered
// question batches between clients. Feedback and verdicts stay on loopback.
import {Config, Effect, Result} from "effect"
import {DecisionModel, endpointTarget} from "../../src/decision-model.ts"
import {hash} from "../../session/rules.ts"
import {evaluate} from "../../session/engine.ts"
import type {Ask} from "../../session/model.ts"
import type {Rule} from "../../session/types.ts"

export const endpoint = "https://generativelanguage.googleapis.com/v1beta/decisions"
export const model = "gemini-decision-2"
export type Batch = {ms:number; inputs:number; scores:(number|null)[]; failure?:string}
export type Scores = Record<string,Batch>

// Reconstruct the exact evidence and question order used by the package.
// Its loopback transport adds a type tag to each serialized question.
export async function replay(scores:Scores, rules:Rule[], prompts:string[], batches:string[], packaged=true) {
  const events = prompts.map(text=>({kind:"prompt" as const,text}))
  const result = await evaluate(rules,events,async (state,questions)=>{
    const wire = packaged ? questions.map(q=>({type:"noul",...q})) : questions
    const key = hash(JSON.stringify([state,wire]))
    const batch = scores[key]
    if (!batches.includes(key) || batch?.scores.length!==questions.length)
      throw Error("Missing ordered decision batch")
    return batch.scores.map(s=>s??undefined)
  })
  return result.filter(r=>r.applicable).map(r=>r.id)
}

export async function judge(scores: Scores, rules: Rule[], budget: number) {
  const token = await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer = DecisionModel.layerFor(endpointTarget({url:endpoint,model,token}))
  const bodies = new Map(rules.map(rule=>[rule.id,rule.body]))
  let remaining = budget
  return (prompts:string[],batches:string[]):Ask => async (state,questions) => {
    if (!questions.every(q=>/^(Match|Compatible) \[/.test(q.instructions))) return questions.map(()=>undefined)
    const [,events,context,...rest] = state.split("\n")
    if (!state.startsWith("The following ordered events") || rest.length ||
      events!==JSON.stringify(prompts.map(text=>({kind:"prompt",text}))) ||
      context && (!context.startsWith("Potential guidance: ") ||
        !JSON.parse(context.slice(20)).every(([id,body]:string[])=>!!body && bodies.get(id!)===body)))
      throw Error("Nonfixture evidence")
    const key = hash(JSON.stringify([state,questions]))
    batches.push(key)
    if (!scores[key]) {
      const start = performance.now()
      if (remaining<5000 || questions.length>8 || Buffer.byteLength(JSON.stringify({state,questions}))>8500)
        throw Error("Receipt budget")
      try {
        const result = await Effect.runPromise(Effect.gen(function*(){
          const engine = yield* DecisionModel
          const answers = yield* engine.ask("receipts",state,questions)
          const usage = (yield* engine.stats).get("receipts")
          if (!usage || usage.unmetered || usage.requests !== 1) throw Error("Missing usage")
          return {ms:Math.round(performance.now()-start), inputs:usage.inputTokens,
            scores:answers.map(a=>Result.isSuccess(a)?a.success:null)}
        }).pipe(Effect.provide(layer),Effect.timeout(4500)))
        scores[key] = result
        remaining -= result.inputs
      } catch {
        scores[key] = {ms:Math.round(performance.now()-start),inputs:0,scores:questions.map(()=>null),failure:"unavailable"}
        remaining -= 5000
      }
    }
    return scores[key]!.scores.map(v=>v??undefined)
  }
}
