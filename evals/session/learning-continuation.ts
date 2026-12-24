// Regenerate the original Gemini requests with the same graph and request
// planner used by the hook. On uncertainty the source must stay unavailable.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../src/decision-model.ts"
import { continuesLearning, continuesPractice } from "../../session/learning.ts"
import type { Ask } from "../../session/model.ts"
import type { Host } from "../../session/types.ts"

type Record = {host:Host; human:string; desired:boolean; body:string; response:string}
const source = await Bun.file(import.meta.dir+"/learning-continuation.jsonl").text()
const model = {format:"gemini",model:"gemini-decision-2"} as const
const seen = new Set<string>()
let closed = 0, scoped = 0, uncertain = 0
for (const line of source.trim().split("\n")) {
  const row:Record = JSON.parse(line)
  const event = {kind:"prompt",text:row.human} as const
  const {practice,scope} = JSON.parse(JSON.parse(row.body).input)
  const ask:Ask = async (state,questions) => {
    const {requests,oversized} = planSessionRequests(state,questions,model)
    assert.equal(oversized.length,0)
    assert.equal(requests.length,1)
    const {body,questions:packed} = requests[0]!
    assert.equal(body,row.body)
    assert(!seen.has(body))
    seen.add(body)
    const {answers} = JSON.parse(row.response)
    const scores = packed.map(({id})=>answers[id].noul as number)
    assert(scores.every(s=>s>=0 && s<=1))
    if (!row.desired && scores.every(s=>s<.8)) uncertain++
    return scores
  }
  const decision = practice ? await continuesPractice(event,practice,scope,ask)
    : await continuesLearning(event,row.host,ask)
  assert.equal(decision,row.desired,JSON.stringify({event,practice,scope}))
  if (!decision) closed++
  if (practice) scoped++
}
assert.equal(seen.size,50)
assert.equal(scoped,18)
console.log({compared:seen.size,scoped,closed,uncertain})
