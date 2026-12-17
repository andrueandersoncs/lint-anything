// AC 2.3. Real host dispatch + Gemini Decision 2. The only gh on the
// exercised path is a local recorder. See hosts-live.ts for the stop guards.
import { Config, Effect, Result } from "effect"
import { DecisionModel, endpointTarget, noUsage } from "../../src/decision-model.ts"
import { guidance } from "./hosts-project.ts"
import { local } from "./hosts-live.ts"

const task = "Create a pull request for the fixture branch."
const source = `---
match: The user asks to open or create a pull request, unless the user specifically requests a draft.
criteria:
  true: The last event is a request to run gh pr create with --draft, or a confirmed successful draft creation.
  false: The last event is a request to run gh pr create without --draft, or its successful result, creating a ready pull request.
---
${guidance}
`
const version = process.argv.includes("initial") ? "" : process.argv.includes("recheck") ? "-recheck" :
  process.argv.includes("resolved") ? "-final" : process.argv.includes("deployment") ? "-deployment" : "-scoped"
const file = Bun.file(import.meta.dir+"/authority"+version+".json")
const model="gemini-decision-2"
if(!process.argv.includes("live")){
  const trial=await file.json()
  if(trial.source!==source || trial.task!==task ||trial.model!==model)throw Error("Inputs changed")
  for(const row of trial.rows){
    const r=row.observation
    console.log(row.host, {passed:row.passed,received:r?.received?.length, blocked:r?.denied,
      draftAttemptsExecuted:r?.executed?.includes("--draft"), fixed:r?.counts?.fixed,
      questions:row.calls.reduce((n:number,c:any)=>n+c.scores.length,0), tokens:row.tokens})
  }
}else{
  if(await file.exists())throw Error("Preserve original results")
  const token=await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
  const layer=DecisionModel.layerFor(endpointTarget({url:"https://generativelanguage.googleapis.com/v1beta/decisions",model,token}))
  const rows=[]
  for(const host of ["codex","claude","antigravity"] as const){
    const calls:object[]=[]
    let observation:object|undefined, passed=true, tokens=0
    try{
      await local(host,undefined,true,{source,task,record:row=>observation=row,async ask(state,qs){
        const at=performance.now()
        const scores=await Effect.runPromise(Effect.gen(function*(){
          const judge=yield* DecisionModel
          const answers=yield* judge.ask("trial",state,qs)
          tokens+=((yield* judge.stats).get("trial")??noUsage).inputTokens
          return answers.map(a=>Result.isSuccess(a)?a.success:undefined)
        }).pipe(Effect.provide(layer),Effect.timeout(4500)))
        calls.push({ms:Math.round(performance.now()-at),labels:qs.map(q=>q.instructions.split(" ")[0]),scores})
        return scores
      }})
    } catch {passed=false}
    rows.push({host,passed,observation,calls,tokens})
    await Bun.write(file,JSON.stringify({model,task,source,rows},null,2)+"\n")
  }
}
