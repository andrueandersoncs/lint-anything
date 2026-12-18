// A conditional comparison after a prompt already passed method screening.
// Each arm sees the same primary score. Only uncertain cases can ask again.
import { Config, Effect, Result } from "effect"
import { join } from "node:path"
import { DecisionModel, endpointTarget, planRequests } from "../../src/decision-model.ts"
import { hash } from "../../timeline/activity.ts"
import { novelPractice } from "../../session/learning.ts"
import { cases } from "./desktop-novelty-cases.ts"

const live = Bun.argv[2] === "live"
const model = "gemini-decision-2"
const file = Bun.file(join(import.meta.dir, "desktop-novelty.json"))
const inputs = hash(JSON.stringify([model,cases]))
type Batch = { key: string; scores: number[]; tokens: number; requests: number }
type Row = { id: string; expected: boolean; before: boolean; after: boolean; batches: Batch[] }
const rows: Row[] = []
if (live && await file.exists()) throw Error("Use a fresh checkout for a new measurement")
const saved = live ? undefined : await file.json() as {inputs: string; rows: Row[]}
if (saved && saved.inputs !== inputs) throw Error("Changed cases")
const layer = live ? DecisionModel.layerFor(endpointTarget({
  model, url: "https://generativelanguage.googleapis.com/v1beta/decisions",
  token: await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))
})) : undefined
for (const {id,human,known,novel} of cases) {
  const batches: Batch[] = []
  const old = saved?.rows[rows.length]
  const after = await novelPractice(human,known,async (state,questions) => {
    const plan = planRequests(state,questions,{model, format:"gemini"})
    const key = hash(JSON.stringify(plan.requests.map(r=>r.body)))
    const batch = layer ? await Effect.runPromise(Effect.gen(function*() {
      const api = yield* DecisionModel
      const answers = yield* api.ask("novelty",state,questions)
      const stats = (yield* api.stats).get("novelty")
      if (!stats || stats.unmetered || !answers.every(Result.isSuccess)) throw Error("Unavailable")
      return {key,scores: answers.map(a=>a.success),tokens: stats.inputTokens,requests:stats.requests}
    }).pipe(Effect.provide(layer),Effect.timeout(4500))) : old?.batches[batches.length]
    if (!batch || plan.oversized.length || batch.key !== key || batch.requests !== plan.requests.length ||
        batch.scores.length !== questions.length || !batch.scores.every(p=>p>=0 && p<=1) || !(batch.tokens>0))
      throw Error("Invalid evidence")
    batches.push(batch)
    return batch.scores
  })
  const row = {id,expected:novel,before:batches[0]!.scores[0]! >= .8,after,batches}
  if (saved && !Bun.deepEquals(old,row)) throw Error("Changed decision")
  rows.push(row)
}
if (saved && saved.rows.length !== rows.length) throw Error("Missing rows")
if (live) await Bun.write(file,JSON.stringify({model,inputs,rows},null,2)+"\n")
for (const expected of [true,false]) {
  const group = rows.filter(r=>r.expected === expected)
  console.log({ expected, total:group.length, before:group.filter(r=>r.before).length,
    after:group.filter(r=>r.after).length, extra:group.filter(r=>r.batches.length>1).length,
    errors:group.filter(r=>r.after!==expected).map(r=>r.id) })
}
