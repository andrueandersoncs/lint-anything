// Offline by default. The captured requests contain only synthetic examples.
// --live repeats these ten requests and prints JSONL without replacing evidence.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../src/decision-model.ts"
import { no, yes } from "../../session/enforcement.ts"
import { localInput, scenarioQuestion } from "../../session/scenario.ts"
import { model, url } from "./incremental-plan.ts"

const input = localInput({kind:"prompt", text:"List installed packages without reinstalling anything."}, "codex")
const work = "The user requests executable software work."
const weather = "The request calls for weather forecasts."
const packages = "The request calls for installed packages."
const operation = "The user requests a package-related operation."
const triple = {a:work, b:work, c:work}
const cases: Record<string, Record<string,string>> = {
  ascending: triple,
  descending: {c:work, b:work, a:work},
  dropFirst: {b:work, c:work},
  dropLast: {a:work, b:work},
  otherLast: {...triple, c:weather},
  otherFirst: {...triple, a:weather},
  sameTopicFirst: {...triple, a:packages},
  differentLengthFirst: {...triple, a:"It rains."},
  precise: {a:operation, b:operation, c:operation},
  repeatAscending: triple
}
const live = Bun.argv.includes("--live")
const saved = (await Bun.file(import.meta.dir + "/batch-position.jsonl").text()).trim().split("\n")
assert.equal(saved.length, Object.keys(cases).length)
if (live) {
  await import("../../dev/model.ts")
  assert(process.env.LINT_ANYTHING_ENDPOINT === url && process.env.LINT_ANYTHING_MODEL === model &&
    process.env.LINT_ANYTHING_API_KEY, "Gemini Decision 2 is not configured")
}
const classify = (p:number) => yes(p) ? "yes" : no(p) ? "no" : "uncertain"
for (const [index,[step,items]] of Object.entries(cases).entries()) {
  const keys = Object.keys(items)
  const plan = planSessionRequests(input, Object.values(items).map(s => scenarioQuestion(s)), {model,format:"gemini"})
  assert.equal(plan.requests.length, 1)
  assert.equal(plan.oversized.length, 0)
  // The independent variable is the response key. Preserve the exact request
  // planner output except for replacing its IDs with the control keys.
  const request = plan.requests[0]!
  const wire = JSON.parse(request.body)
  wire.questions = Object.fromEntries(keys.map((key,i) => [key, wire.questions[request.questions[i]!.id]]))
  const body = JSON.stringify(wire)
  const row = JSON.parse(saved[index]!)
  assert.equal(row.step, step)
  assert.equal(row.body, body)
  assert.equal(row.status, 200)
  if (live) {
    const result = await fetch(url, {method:"POST", redirect:"error", signal:AbortSignal.timeout(30000),
      headers:{"content-type":"application/json","x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!}, body})
    assert(result.ok, "HTTP " + result.status)
    row.response = await result.text()
    row.at = new Date().toISOString()
  }
  const { answers, usage } = JSON.parse(row.response)
  assert.deepEqual(Object.keys(answers).sort(), keys.sort())
  const observations = keys.map(key => {
    const p = answers[key].noul
    assert(Number.isFinite(p) && p >= 0 && p <= 1)
    return [key, p, classify(p)]
  })
  // Report observed shifts. A future provider returning equal scores is a
  // legitimate result, so no expectation requires a numerical discrepancy.
  if (live) console.log(JSON.stringify(row))
  else console.log(step, usage.total_input_tokens, JSON.stringify(observations))
}
