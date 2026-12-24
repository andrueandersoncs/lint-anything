// Compare replay from scratch with exact incremental traversal. Both paths
// must work independently. The final request is identical on either path.
import assert from "node:assert/strict"
import { matches } from "../../../../session/engine.ts"
import type { Context } from "../../../../session/context.ts"
import { localInput, scenarioQuestion } from "../../../../session/scenario.ts"
import type { Ask } from "../../../../session/model.ts"
import type { Event, Rule } from "../../../../session/types.ts"
import { node, prompt } from "../../contextual-fixture.ts"

const alternatives = ["invitation", "practice"]
const instruction = (id:string,parents:string[]) =>
  node(id,"The review succeeded.","result",parents,"Record the review.")
const rules:Rule[] = [
  {...node("invitation","","prompt",[],"",true),when:{signal:"practice-invited"}},
  node("practice","The operation starts a practice review.","request",[],"",true),
  instruction("direct", alternatives),
  // The same child is reachable through two sides of a diamond.
  {...node("shared","","result",alternatives),when:{success:true}},
  {...node("examples","","result",["shared"]),when:{signal:"practice-ready"}},
  {...node("scope","","result",["shared"]),when:{tool:"Bash"}},
  instruction("nested", ["examples","scope"])
]

const observed = new Set<string>()
for (const invited of [true,false]) for (const score of [.99,.01,.5]) {
  const tool = {tool:"Bash",call:"review",text:"Run the helper."}
  const events:Event[] = [
    {...prompt("Review the practice."),signals:invited?["practice-invited"]:[]},
    {kind:"request",...tool},
    {kind:"result",...tool,success:true,signals:["practice-ready"]}
  ]
  let previous:Context["previous"]
  let scored = 0
  for (const [i,event] of events.entries()) {
    const reply:Ask = async (input,questions)=>questions.map(({instructions,label})=>{
      if (label?.startsWith("Compatible [")) return .99
      if (label?.startsWith("Conflict [")) return .01
      if (instructions===scenarioQuestion(rules[1]!.match).instructions) {
        assert.equal(input,localInput(events[1]!))
        return score
      }
      assert.equal(instructions,scenarioQuestion(rules[2]!.match).instructions)
      assert.equal(input,localInput(events[2]!))
      observed.add(JSON.stringify([input,instructions]))
      return .99
    })
    const history=events.slice(0,i+1)
    const full=await matches(rules,history,reply)
    const context:Context={model:"offline",live:true,previous}
    const incremental=await matches(rules,history,async (input,questions)=>{
      if (!JSON.parse(input).instructions) {
        assert.equal(input,localInput(event))
        if (i===2) scored+=questions.length
      }
      return reply(input,questions)
    },{context})
    previous=context.next
    assert.deepEqual(incremental,full)
    if (i!==2) continue
    const expected=invited || score===.99 ? true : score===.01 ? false : undefined
    for (const id of ["direct","nested"]) assert.equal(incremental.get(id),expected)
    assert.equal(scored>0,expected===true)
  }
}
assert.equal(observed.size,1)
console.log("Verified 12 shared-child decisions, including missing and unresolved prerequisites.")
