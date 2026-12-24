// Replay the two questions about the sentence itself. Changing its position
// may alter a structural comparison, but must not alter either local request.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../src/decision-model.ts"
import { patternIssues } from "../../session/patterns.ts"
import { node } from "./contextual-fixture.ts"
import { model } from "./incremental-plan.ts"

const file = await Bun.file(import.meta.dir+"/pattern-wording.jsonl").text()
const subjects = new Set<string>()
const counts = {allow:0, instruction:0, private:0}
for (const line of file.trim().split("\n")) {
  const {subject,expect,body,response}:{
    subject:string; expect:keyof typeof counts; body:string; response:string
  } = JSON.parse(line)
  assert(!subjects.has(subject))
  subjects.add(subject)
  counts[expect]++
  const {answers} = JSON.parse(response)
  for (const nested of [false,true]) {
    const rule = node("subject",subject,"prompt",nested ? ["parent"] : undefined)
    const graph = nested ? [node("parent","The input concerns changes.","prompt"),rule,
      node("other","The request concerns a document.","prompt",["parent"])] : [rule]
    let local = 0
    const issues = await patternIssues(graph,[rule],async (input,questions)=>{
      const view = JSON.parse(input)
      assert.equal(view.subject,subject)
      // Isolate the local audit. Structural checks have their own full
      // graph recordings in graph-accuracy.jsonl.
      if (view.node) return questions.map(()=>.01)
      assert.deepEqual(view,{subject})
      const {requests} = planSessionRequests(input,questions,{model,format:"gemini"})
      assert.equal(requests.length,1)
      const request = requests[0]!
      assert.equal(request.body,body)
      local++
      return request.questions.map(q=>answers[q.id].noul)
    })
    assert.equal(local,1)
    assert.equal(issues.some(i=>i.problem.includes("prescribes")),expect==="instruction",subject)
    if (expect!=="instruction")
      assert.equal(issues.some(i=>i.problem.includes("private state")),expect==="private",subject)
  }
}
assert.deepEqual(counts,{allow:13,instruction:7,private:11})
console.log("Local pattern checks at the root and below a shared parent",counts)
