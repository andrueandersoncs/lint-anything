// Exercise both orders of two offers. Repeat first with a shared child,
// then with distinct names and guidance but identical agreement questions.
// This script uses only the disposable loopback endpoint.
import assert from "node:assert/strict"
import { node } from "../../contextual-fixture.ts"
import { scenarioQuestion } from "../../../../session/scenario.ts"
import { cacheReport } from "../../../../timeline/trace-cache.ts"
import { installed, linked, log, matchCalls } from "./fixture.ts"

const approve = "May I implement the proposed guide as written?"
const revise = "Should I revise the proposed guide first?"
const other = "Would you like me to explain the timeout?"
const parents = [
  node("approve","The agent asks for approval to implement the proposed guide.","question"),
  node("revise","The agent asks whether to revise the proposed guide first.","question"),
]
const agreement = "The user agrees."
const orders = [[approve,revise,other],[revise,approve,other]]
const digests = new Set<string>()
for (const shared of [true,false]) {
  const children = shared
    ? [node("agree",agreement,"prompt",["approve","revise"],"Follow the confirmed choice.")]
    : [node("implement",agreement,"prompt",["approve"],"Implement the guide."),
       node("edit",agreement,"prompt",["revise"],"Revise the proposal.")]
  const p = await installed([...parents,...children],[
    [parents[0]!.match,[approve]],[parents[1]!.match,[revise]],[agreement,["Yes."]],
    [children[0]!.criteria!.false,[approve,revise,other]]
  ])
  try {
    for (const [order,questions] of orders.entries()) {
      const id = "order-"+order
      await p.invoke(id,0,"UserPromptSubmit",{prompt:"Ask me before making changes."})
      for (const [i,question] of questions.entries()) {
        await p.invoke(id,i,"Stop",{last_assistant_message:question})
        const text = await p.invoke(id,i+1,"UserPromptSubmit",{prompt:linked(question)})
        for (const child of children) {
          const wanted = question!==other && (shared || child.id===(question===approve?"implement":"edit"))
          assert.equal(text.includes(child.body),wanted,child.id)
        }
      }
      const events=await p.read(id,shared?"shared":"separate")
      assert.deepEqual(events.map(e=>e.kind),["prompt",...questions.flatMap(()=>["stop","prompt"])])
      const rows=questions.map((question,i)=>{
        const stop=events[2*i+1]!, reply=events[2*i+2]!
        const parent=stop.graph!.filter(n=>parents.some(r=>r.id===n.id) && n.applicable).map(n=>n.id)
        assert.deepEqual(parent,question===approve ? ["approve"] : question===revise ? ["revise"] : [])
        const offers=matchCalls(stop)
        assert(offers.length)
        for (const call of offers)
          assert.deepEqual(JSON.parse(call.state),{hook_event_name:"Stop",last_assistant_message:question})
        const calls=matchCalls(reply)
        assert.equal(calls.length,i===0?1:0)
        if (calls[0]) {
          const call=calls[0]
          assert.deepEqual(call.questions.map(q=>q.instructions),[scenarioQuestion(agreement).instructions])
          assert.deepEqual(JSON.parse(call.state),{hook_event_name:"UserPromptSubmit",prompt:"Yes."})
          const digest=call.providers[0]?.requests[0]?.digest
          assert(digest)
          digests.add(digest)
        }
        const nodes=reply.graph!.filter(n=>children.some(r=>r.id===n.id))
        if (i===2) assert(nodes.every(n=>n.source==="pruned"))
        return nodes.find(n=>n.applicable)
      })
      const [cold,warm,closed]=rows
      assert(cold?.promptBatch && cold.promptBatch===warm?.promptBatch)
      assert.equal(cold.source,"asked")
      assert.equal(warm.source,"reused")
      assert.equal(warm.score,cold.score)
      assert.equal(cold.id===warm.id,shared)
      assert.equal(closed,undefined)
      const report=cacheReport(events)
      assert.equal(report.reused,1)
      assert.equal(report.linked,report.reused)
      assert.equal(report.avoided,1)
      log(id,cold.id,warm.id,report.avoided,"request avoided")
    }
  } finally { await p.close() }
}
assert.equal(digests.size,1)
log("Identical agreement requests across IDs, guidance and paths",...digests)
