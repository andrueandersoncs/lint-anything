// Replay the isolated file branch for studies recorded before joint discovery.
import { Effect, Result } from "effect"
import { DecisionModel } from "../../src/decision-model.ts"
import type { Ask } from "../../session/model.ts"
import { type Context, fileView, reviewFiles, verifyFile } from "../../learning/detect.ts"
export { fileDecision as classify } from "../../learning/detect.ts"

export const detect = Effect.fn("detect")(function* (context:Context) {
  const model = yield* DecisionModel
  const ask:Ask = async (state,questions) =>
    (await Effect.runPromise(model.ask("feedback",state,questions))).map(r=>Result.isSuccess(r)?r.success:undefined)
  const view = fileView(context)
  return yield* Effect.promise(async()=>{
    const initial = await reviewFiles(view,ask)
    return verifyFile(context,view.state,initial,ask,false)
  })
})
