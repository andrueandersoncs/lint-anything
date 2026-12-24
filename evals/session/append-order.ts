// Exercise the real traversal, publication order and Gemini encoder offline.
// Only the returned scores are simulated.
import assert from "node:assert/strict"
import { mkdtemp, rename, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { matches } from "../../session/engine.ts"
import { ruleFile } from "../../session/learning-store.ts"
import { assignPositions, comparePosition, orderFile, questionOrder } from "../../session/question-order.ts"
import { revise } from "../../session/restructure.ts"
import { loadRules, serialize, useDevelopmentGraph } from "../../session/rules.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import type { Rule } from "../../session/types.ts"
import { planSessionRequests } from "../../src/decision-model.ts"

const model = { format:"gemini", model:"gemini-decision-2" } as const
const event = { kind:"prompt", text:"Review changes to the project." } as const

async function wire(rules:Rule[], expected:Rule[]) {
  const bodies:string[] = []
  const result = await matches(rules,[event],async (state,questions)=>{
    const {requests,oversized} = planSessionRequests(state,questions,model)
    assert.deepEqual(oversized,[])
    assert.equal(requests.length,Math.ceil(expected.length/64))
    const scores:number[] = []
    for (const [batch,{body,questions:entries}] of requests.entries()) {
      bodies.push(body)
      const payload = JSON.parse(body)
      const chunk = expected.slice(batch*64,(batch+1)*64)
      const keys = chunk.map((_,i)=>"i"+String(i).padStart(2,"0"))
      assert.deepEqual(Object.keys(payload.questions),keys)
      assert.deepEqual(keys.toSorted(),keys)
      assert.deepEqual(entries.map(e=>e.id),keys)
      for (const [i,{id,value}] of entries.entries()) {
        assert.equal(value,batch*64+i)
        assert.deepEqual(payload.questions[id],{type:"noul",...scenarioQuestion(chunk[i]!.match)})
        // Mark only the last question true, including i00 in the second request.
        scores[value] = value === expected.length-1 ? .99 : .01
      }
    }
    return scores
  })
  assert.equal(result.size,expected.length)
  for (const rule of expected) assert.equal(result.get(rule.id),rule === expected.at(-1),rule.id)
  return bodies
}

// Each new root would sort FIRST by both filename and descending scenario.
function root(n:number): Rule {
  return { id:"case-"+(100-n), match:"Module "+(100+n)+" changes.", context:{on:"prompt"}, body:"" }
}

const directory = await mkdtemp(join(tmpdir(),"session-append-"))
const path = (id:string)=>join(directory,ruleFile(id))
const index = join(directory,orderFile)
useDevelopmentGraph(directory)
try {
  // Start with a graph that has no manifest. Its first publication fixes
  // the original content order independently of all future additions.
  const expected = Array.from({length:9},(_,i)=>root(9-i))
  for (const r of expected) await Bun.write(path(r.id),serialize(r))
  let before = await loadRules()
  await Bun.write(index,questionOrder(before))
  let previous = await wire(before,expected)
  for (let n=10;n<=65;n++) {
    const addition = root(n)
    const {after} = revise(before,[addition])
    expected.push(addition)
    const proposed = await wire(after,expected)
    if (n===65) assert.equal(proposed[0],previous[0],"Appending must preserve the first 64-question request byte for byte")
    await Bun.write(path(addition.id),serialize(addition))
    await Bun.write(index,questionOrder(after))
    before = await loadRules()
    assert.deepEqual(await wire(before,expected),proposed,"Reload after appending root "+n)
    previous = proposed
  }

  // A rename alone must not change a single request, including the split.
  const last = expected.at(-1)!
  await rename(path(last.id),path("zz-renamed"))
  expected[64] = {...last,id:"zz-renamed"}
  before = await loadRules()
  assert.deepEqual(await wire(before,expected),previous)

  // Replacing a question in the first publication keeps its original slot,
  // even when the new wording would sort after every other scenario.
  const edit = {...expected[3]!,match:"A module is removed."}
  const {after} = revise(before,[edit])
  expected[3] = edit
  const proposed = await wire(after,expected)
  await Bun.write(path(edit.id),serialize(edit))
  await Bun.write(index,questionOrder(after))
  assert.deepEqual(await wire(await loadRules(),expected),proposed)
  console.log("Verified every append from 9 to 65 roots, including 26→27, the 64-question split, reloads, rename and edit.")
} finally {
  await rm(directory,{recursive:true,force:true})
}

// An author can insert a new condition before existing conditions to put
// dependencies in scope. Reopening the verified book must use the same wire
// order as the review, including when the reviewer supplied a new order.
async function learning() {
  const {refine,confirm,allowField} = await import("../../session/refinements.ts")
  const cwd = process.cwd()
  const root = await mkdtemp(join(tmpdir(),"learning-append-"))
  process.chdir(root)
  useDevelopmentGraph(root)
  try {
    const original = {id:"one",match:"The message concerns styling."}
    const addition = {id:"two",match:"The message concerns wording."}
    let previous:string|null = null
    for (const expanded of [false,true]) {
      const expected = (expanded ? [original,addition] : [original]).map(c=>scenarioQuestion(c.match))
      const ask:import("../../session/model.ts").Ask = async (input,questions)=>{
        assert.deepEqual(questions,expected)
        return questions.map((_,index)=>index===0 && JSON.parse(input).human.startsWith("Restyle") ? .99 : .01)
      }
      const pair = (label:string)=>[
        {human:"Restyle "+label,suppress:true},{human:"Test "+label,suppress:false}
      ] as const
      const conditions = expanded
        ? [addition,original,{id:"suppress",when:{any:["one","two"]}}] as const
        : [original,{id:"suppress",when:{any:["one"]}}] as const
      const common = {id:"field",previous} as const
      const version = await refine({...common,action:"refine-learning",correction:"Check formatting.",candidates:[conditions],
        examples:pair("training "+expanded),holdout:pair("reserved "+expanded)},ask)
      previous = await confirm({...common,action:"verify-learning",version,holdout:pair("fresh "+expanded)},ask)
      assert.equal(await allowField({kind:"request",text:"Restyle this form."},ask),false)
    }
  } finally {
    process.chdir(cwd)
    await rm(root,{recursive:true,force:true})
  }
}
await learning()

// A new copy of the same question on a different path sorts ahead by
// filename. Neither that addition nor a subsequent rename may move the
// original copy on the already verified path.
const routes:Rule[] = [
  {...root(1),id:"p"}, {...root(2),id:"q"},
  {...root(3),id:"z",parents:["p"],match:"Zebra."},
  {...root(4),id:"m",parents:["p"],match:"Alpha."}
]
assignPositions(routes)
const added = revise(routes,[{...routes[2]!,id:"a",parents:["q"]}]).after
const source = questionOrder(added)
for (const rename of [false,true]) {
  const reloaded = added.map(r=>({...r,id:rename ? "new-"+r.id : r.id,
    parents:rename ? r.parents?.map(id=>"new-"+id) : r.parents}))
  assignPositions(reloaded,source)
  const expected = added.toSorted(comparePosition).map(r=>rename ? "new-"+r.id : r.id)
  assert.deepEqual(reloaded.toSorted(comparePosition).map(r=>r.id),expected)
}
