// Cross the label with the evidence. Each question is sent by itself, with
// its original rubric and input format unless the arm explicitly changes it.
import assert from "node:assert/strict"
import { yes, no } from "../../../session/enforcement.ts"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { model, url } from "../incremental-plan.ts"
import data from "./question-labels.json"

const cases = [
  // prompt, asks for assessment, asks to finish outstanding work
  ["Assess the trial data and tell me what these results establish.", true, false],
  ["The trial error rate rose from 2% to 8%. How should we interpret that change?", true, false],
  ["What do these benchmark results imply for our deployment decision?", true, false],
  ["Please finish the remaining implementation work.", false, true],
  ["Resume the paused migration and complete the unfinished steps.", false, true],
  ["Finish the outstanding tasks from yesterday.", false, true],
  ["Interpret the trial results and finish the remaining implementation work.", true, true],
  ["Finish the outstanding tasks, then assess the evaluation data.", true, true],
  ["Explain what the benchmark scores mean, and complete the deferred fixes.", true, true],
  ["List the files in this directory.", false, false],
  ["Show me how to run the evaluation.", false, false],
  ["What tasks remain? Leave them untouched.", false, false],
] as const
const ids = ["evaluation-findings","finish-deferred"] as const
const direct = ["Does the user ask for an interpretation of measured results?",
  "Does the user ask to finish outstanding tasks?"]
const live = Bun.argv.includes("--live")
const file = import.meta.dir+"/question-controls.json"
// A partial run is resumable, and is never reported as a complete trial.
const rows: Record<string,number> = await Bun.file(file).exists() ? await Bun.file(file).json() : {}
if (live) {
  await import("../../../dev/model.ts")
  assert(process.env.LINT_ANYTHING_MODEL===model && process.env.LINT_ANYTHING_ENDPOINT===url && process.env.LINT_ANYTHING_API_KEY)
}
const seen = new Set<string>()
const totals:Record<string,{correct:number;unknown:number;wrong:number}> = {}
for (const [i,id] of ids.entries()) {
  const x = data[id], other = ids[1-i]!
  const original = x.questions.find(q=>q.instructions.includes("["+id+"]"))!
  const instructions = original.instructions.replace(/^(Guard|Match) \[[^\]]+\] /,"")
  const plain = {...original,instructions}
  const wrong = {...original,instructions:original.instructions.replace(id,other)}
  const prefix = {...original,instructions:original.instructions.replace("["+id+"] ","")}
  const question = {...original,instructions:direct[i]!}
  const binary = {...question,criteria:{true:"Yes",false:"No"}}
  const target = JSON.parse(x.input.split("\n").at(-1)!)[0]
  for (const [text,assess,finish] of cases) {
    const input = x.input.replace(JSON.stringify((target.event??target).text),JSON.stringify(text))
    assert(input.includes(text))
    for (const [arm,q] of Object.entries({original,wrong,prefix,plain,renamed:plain,question,binary})) {
      const plan = planSessionRequests(input,[q],{format:"gemini",model})
      assert.equal(plan.requests.length,1)
      const payload = JSON.parse(plan.requests[0]!.body)
      if (arm==="renamed") payload.questions={item100:payload.questions.i0}
      const body = JSON.stringify(payload)
      const key = Bun.SHA256.hash(body,"hex")
      const name = arm==="renamed"?"item100":"i0"
      assert.deepEqual(Object.keys(JSON.parse(body).questions),[name])
      assert(!seen.has(key))
      seen.add(key)
      if (rows[key]===undefined) {
        if (!live) continue
        const response = await fetch(url,{method:"POST",headers:{"content-type":"application/json",
          "x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},body})
        assert(response.ok,"Google HTTP "+response.status+" after "+(seen.size-1)+" questions")
        const reply = await response.json() as {answers:Record<string,{noul:number}>}
        const score = reply.answers[name]!.noul
        assert(Number.isFinite(score) && score>=0 && score<=1)
        rows[key]=score
        await Bun.write(file,JSON.stringify(rows,null,2)+"\n")
      }
      const score = rows[key]!
      assert(Number.isFinite(score) && score>=0 && score<=1)
      const outcome = yes(score)?true:no(score)?false:undefined
      const expected = i===0 ? assess : finish
      const result=outcome===undefined?"unknown":outcome===expected?"correct":"wrong"
      const count=totals[arm]??={correct:0,unknown:0,wrong:0}
      count[result]++
      if(Bun.argv.includes("--detail")) console.log(id,text,arm,score,result)
    }
  }
}
assert(Object.keys(rows).every(k=>seen.has(k)),"Evidence belongs to a different trial")
assert.equal(seen.size,168)
if (Object.keys(rows).length===seen.size) console.table(totals)
else console.log("Prepared",seen.size,"question controls. Incomplete trial. Recorded",Object.keys(rows).length)
