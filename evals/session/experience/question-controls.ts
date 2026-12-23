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
const predicates = [
  ["to assess trial data","for an interpretation of measured results"],
  ["to finish the remaining work","to finish outstanding tasks"]
] as const
const live = Bun.argv.includes("--live")
const wording = Bun.argv.includes("--wording")
const dump = Bun.argv.includes("--requests")
assert(!dump || !live,"Inspect a trial offline")
const file = import.meta.dir+(wording?"/question-wording.json":"/question-controls.json")
// A partial run is resumable, and is never reported as a complete trial.
const rows: Record<string,number> = await Bun.file(file).exists() ? await Bun.file(file).json() : {}
// Both trials use the same model and endpoint. Reuse only byte-identical
// requests. Never reuse an answer based on the condition or example alone.
const otherFile = Bun.file(import.meta.dir+(wording?"/question-controls.json":"/question-wording.json"))
const prior: Record<string,number> = await otherFile.exists() ? await otherFile.json() : {}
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
  const [existing,rephrased] = predicates[i]!
  const question = {...original,instructions:"Does the user ask "+rephrased+"?"}
  const binary = {...question,criteria:{true:"Yes",false:"No"}}
  const target = JSON.parse(x.input.split("\n").at(-1)!)[0]
  const release = [(target.event??target).text as string,true,false] as const
  const inputs = wording ? [release,...cases] : cases
  for (const [text,assess,finish] of inputs) {
    const input = x.input.replace(JSON.stringify((target.event??target).text),JSON.stringify(text))
    assert(input.includes(text))
    // Hold the words of the human prompt fixed. Removing only the preamble
    // preserves the exact serialized event. Human text alone is a control.
    const probes = []
    if (wording) {
      assert(instructions.endsWith("The user asks "+existing+"."))
      const evidence = {full:input,event:input.slice(input.indexOf("\n")+1),human:text}
      const event = JSON.parse(evidence.event)[0]
      assert.equal((event.event??event).text,text)
      for (const [form,state] of Object.entries(evidence)) {
        for (const [variant,predicate] of Object.entries({existing,rephrased})) {
          const forms={statement:"The user asks "+predicate+".",direct:"Does the user ask "+predicate+"?"}
          for (const [name,instructions] of Object.entries(forms))
            for (const rubric of ["original","none"])
              probes.push({arm:[form,variant,name,rubric].join(" "),q:{...plain,instructions},state,omit:rubric==="none"})
        }
      }
    } else {
      for (const [arm,q] of Object.entries({original,wrong,prefix,plain,renamed:plain,question,binary}))
        probes.push({arm,q,state:input,omit:false})
    }
    for (const {arm,q,state,omit} of probes) {
      const plan = planSessionRequests(state,[q],{format:"gemini",model})
      assert.equal(plan.requests.length,1)
      const payload = JSON.parse(plan.requests[0]!.body)
      if (omit) delete payload.questions.i0.criteria
      if (arm==="renamed") payload.questions={item100:payload.questions.i0}
      const body = JSON.stringify(payload)
      const key = Bun.SHA256.hash(body,"hex")
      const name = arm==="renamed"?"item100":"i0"
      assert.deepEqual(Object.keys(JSON.parse(body).questions),[name])
      assert(!seen.has(key))
      seen.add(key)
      if (prior[key]!==undefined) rows[key]??=prior[key]
      if (dump) console.log(JSON.stringify({id,arm,expected:i===0?assess:finish,key,body,score:rows[key]??null}))
      if (rows[key]===undefined) {
        if (!live) continue
        const response = await fetch(url,{method:"POST",headers:{"content-type":"application/json",
          "x-goog-api-key":process.env.LINT_ANYTHING_API_KEY!},body})
        if (!response.ok) {
          const failure = await response.json().catch(()=>undefined) as {error?:{message?:string}}|undefined
          throw new Error("Google HTTP "+response.status+", "+Object.keys(rows).length+" recorded. "+(failure?.error?.message?.split("\n")[0]??response.statusText))
        }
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
      if(!dump && Bun.argv.includes("--detail")) console.log(id,text,arm,score,result)
    }
  }
}
assert(Object.keys(rows).every(k=>seen.has(k)),"Evidence belongs to a different trial")
assert.equal(seen.size,wording?624:168)
if (!dump) {
  if (Object.keys(rows).length===seen.size) console.table(totals)
  else console.log("Prepared",seen.size,"question controls. Incomplete trial. Recorded",Object.keys(rows).length)
}
