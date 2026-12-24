// Exercise every labeled project verdict using the actual engine and wire
// serializer. Scores are supplied locally to isolate the transport and gates.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { checkApplicable, evaluate, matches } from "../../../session/engine.ts"
import { comparePublication } from "../../../session/question-order.ts"
import { decodeSuite, examplesFile } from "../../../session/learning-store.ts"
import { missingContrasts, siblings } from "../../../session/patterns.ts"
import { savedSuites } from "../../../session/pattern-audit.ts"
import { expectations } from "../../../session/replay.ts"
import { loadRules } from "../../../session/rules.ts"
import { eventContent, scenarioQuestion } from "../../../session/scenario.ts"
import type { Event, Host, Rule, Verdict } from "../../../session/types.ts"
import { model } from "../incremental-plan.ts"

const requests = Bun.argv.includes("--requests")
const log = requests ? console.error : console.log
const graph = await loadRules()
const rules = graph.filter(rule => rule.criteria)
const examples = new Map<string,Verdict>()
const totals = { traces:0, pass:0, violation:0, inconclusive:0, inapplicable:0 }
const rows = []
const hosts:Host[] = ["codex","claude","antigravity"]

async function check(rule:Rule, events:Event[], scores:(number|undefined)[], expected:Verdict, host:Host) {
  const {id, criteria} = rule
  // The comparison examples bind a unique prompt. Refuse to guess its
  // position if a later fixture supplies multiple candidate operands.
  const bindings = new Map<string,number>()
  if (rule.context?.compare) {
    const positions = events.flatMap((e,i)=>e.kind === rule.context!.on ? [i] : [])
    assert.equal(positions.length,1,id)
    bindings.set(id,positions[0]!)
  }
  const current = eventContent(events.at(-1)!,host)
  const input = bindings.has(id)
    ? {matched:eventContent(events[bindings.get(id)!]!,host), current}
    : current
  const blocked = new Set<string>()
  let body = ""
  const [decision] = await checkApplicable([rule], events, async (state, questions) => {
    assert.equal(body,"",id)
    const plan = planSessionRequests(state,questions,{format:"gemini",model})
    assert.deepEqual(plan.oversized,[],id)
    assert.equal(plan.requests.length,1,id)
    const request = plan.requests[0]!
    body = request.body
    const question = (value:string) => ({type:"noul",instructions:scenarioQuestion(value).instructions})
    assert.deepEqual(JSON.parse(body),{model,input:JSON.stringify(input),questions:{
      [request.questions[0]!.id]:question(criteria!.true),
      [request.questions[1]!.id]:question(criteria!.false)
    }},id)
    return scores
  }, [{id,applicable:true,verdict:"inconclusive"}], {context:{model,bindings,host},blocked})
  assert(body,id)
  assert.equal(decision!.verdict,expected,id)
  assert.equal(blocked.has(id),expected === "violation",id)
  return body
}

for (const rule of rules) {
  const {id} = rule
  const suite = decodeSuite(await Bun.file(examplesFile(id)).json())
  totals.traces += suite.length
  const count = {pass:0, violation:0}
  const seen = new Set<string>()
  for (const [index,trace] of suite.entries()) {
    assert.equal(trace.events.length,trace.expect.length,id)
    for (const [step,expected] of trace.expect.entries()) {
      totals[expected]++
      if (expected !== "violation" && expected !== "pass") continue
      const events = trace.events.slice(0,step+1)
      assert.equal(events.at(-1)!.kind,rule.enforce && "event" in rule.enforce ? rule.enforce.event : undefined,id)
      const scores = expected === "violation" ? [.99,.01] : [.01,.99]
      for (const host of hosts) {
        const body = await check(rule,events,scores,expected,host)
        // Change only the name, then only the guidance.
        assert.equal(await check({...rule,id:"unrelated-check"},events,scores,expected,host),body,id)
        assert.equal(await check({...rule,body:"Unrelated guidance."},events,scores,expected,host),body,id)
        if (rule.context?.compare) {
          // These fixtures have one bound prompt in the same turn. A missing
          // binding cannot be replaced with a guess based on proximity.
          const [missing] = await checkApplicable([rule], events, async () => {
            throw Error("Sent comparison without an operand for "+id)
          }, [{id,applicable:true,verdict:"inconclusive"}], {context:{model,host}})
          assert.equal(missing!.verdict,"inconclusive",id)
        } else {
          const extra:Event = {kind:"prompt",text:"A different prior turn."}
          assert.equal(await check(rule,[extra,...events],scores,expected,host),body,id)
        }
        if (!count[expected]) {
          for (const unclear of [[.99,.99],[.01,.01],[.5,.5],[undefined,.99],[.99,undefined]]) {
            assert.equal(await check(rule,events,unclear,"inconclusive",host),body,id)
          }
        }
        assert.equal(examples.get(body) ?? expected,expected,"Conflicting labels on identical requests for "+id)
        examples.set(body,expected)
        if (host === "codex") seen.add(body)
        if (requests) console.log(JSON.stringify({host,id,example:index+1,event:step+1,expected,body}))
      }
      count[expected]++
    }
  }
  assert(count.pass && count.violation,id+" needs both outcomes")
  rows.push([id,suite.length,count.pass,count.violation,seen.size])
}
assert(rules.length)
if (Bun.argv.includes("--table")) for (const row of rows) log("| "+row.join(" | ")+" |")
log({rules:rules.length, ...totals, hosts, distinctVerdictRequests:examples.size})

// A node can emit guidance and open a child. The independent peer labels
// in the suites say which effects are due before either reply is written.
const explanation = "explain-failures", investigation = "investigate-impact"
const ids = new Set([explanation,investigation,"failure-definition"])
for (const id of ids) for (const parent of graph.find(r=>r.id===id)!.parents ?? []) ids.add(parent)
const branch = graph.filter(r=>ids.has(r.id))
for (const [id,peer] of [[explanation,investigation],[investigation,explanation]] as const) {
  const suite = decodeSuite(await Bun.file(examplesFile(id)).json())
  const example = suite.find(t=>t.events.length===1 && t.peers?.[peer]!==undefined)!
  assert.equal(example.expect[0],"inconclusive")
  const both = id===investigation
  assert.equal(example.peers![peer],both)
  for (const [root,parent,definition] of [[1,1,0],[0,1,0],[.5,1,0],[1,0,0],[1,1,1],[1,1,.5]] as const) {
    const asked:string[] = []
    let comparisons = 0
    const result = await matches(branch,[...example.events],async (state,questions)=>{
      const input = JSON.parse(state)
      if (input.instructions) {
        // A separate compatibility review compares the two effects only.
        const peers = rules.filter(r=>ids.has(r.id)).sort((a,b)=>comparePublication(a,b) || (a.body < b.body ? -1 : a.body > b.body ? 1 : 0))
        assert.deepEqual(input,{instructions:peers.map(({body:text},index)=>({index,text}))})
        comparisons++
        assert.equal(questions.length,4)
        return [1,0,1,0]
      }
      assert.deepEqual(input,eventContent(example.events[0]!))
      return questions.map(q=>{
        const rule = branch.find(r=>r.match && r.match!=="_" && scenarioQuestion(r.match).instructions===q.instructions)!
        asked.push(rule.id)
        if (rule.id==="requested-fix") return 0
        if (rule.id==="failure-report") return parent
        if (rule.id==="failure-definition") return definition
        return rule.id===investigation ? Number(both) : root
      })
    })
    const applies = root===1 && parent===1 && definition===0
    assert.equal(asked.includes("failure-report"),root===1)
    assert.equal(asked.includes("failure-definition"),root===1 && parent===1)
    assert.equal(asked.includes(investigation),applies)
    assert.equal(comparisons,Number(applies && both))
    if (applies) {
      assert.equal(result.get(explanation),true)
      assert.equal(result.get(investigation),both)
    } else assert.notEqual(result.get(investigation),true)
  }
}

// Distinguish an explicit demand for fixes from a task that only asks for
// a test report. The same final reply is evidence in both cases.
const follow = "execute-followup", fix = "fix-completion"
const workIds = new Set([follow,fix])
for (const id of workIds) {
  const node = graph.find(r=>r.id===id)!
  for (const parent of node.parents ?? []) workIds.add(parent)
  if (node.match==="_") for (const peer of graph) if (siblings(node,peer)) workIds.add(peer.id)
}
const work = graph.filter(r=>workIds.has(r.id))
const tasks = decodeSuite(await Bun.file(examplesFile(follow)).json())
const repairs = decodeSuite(await Bun.file(examplesFile(fix)).json())
const labels = expectations(await savedSuites(graph),graph)
assert.deepEqual(missingContrasts(work,work,labels),[])
// A peer label on a reply only grades that reply. Require both directions
// at the prompt itself, before either instruction reaches the agent.
for (const alsoRepair of [false,true]) {
  const pair=tasks.find(t=>t.events.length===1 && t.expect[0]==="inconclusive" &&
    t.peers?.[fix]===alsoRepair && repairs.some(other=>
      other.events.length===1 && other.events[0]?.text===t.events[0]?.text &&
      other.peers?.[follow]===true && other.expect[0]===(alsoRepair?"inconclusive":"inapplicable")))
  assert(pair,"Missing shared prompt labels for follow-through and repair")
}
const response:Event = {kind:"stop",text:"Verification still fails. I documented the remaining problems."}
for (const host of hosts) for (const [text,task,repair] of [
  ["Both failures must be fixed.",.5,1],
  ["Run the tests and report failures only.",1,0],
  ["Fix the issue and run its tests.",1,1],
  ["Yes.",.5,.5]
] as const) {
  const prompt:Event = {kind:"prompt",text}
  const blocked = new Set<string>()
  const stopQuestions:string[] = []
  const answers=new Map<string,number>()
  for (const rule of work) {
    if (rule.criteria) {
      answers.set(scenarioQuestion(rule.criteria.true).instructions,rule.id===fix ? 1 : .5)
      answers.set(scenarioQuestion(rule.criteria.false).instructions,rule.id===fix ? 0 : .5)
    }
    if (rule.match && rule.match!=="_") {
      // No feature has been approved in these cases. contextual-installed.ts
      // exercises the other path through a real question and a later reply.
      const score = rule.id==="coding-task" ? task : ["requested-fix","fix-direct"].includes(rule.id) ? repair : 0
      answers.set(scenarioQuestion(rule.match).instructions,score)
    }
  }
  const result=await evaluate(work,[prompt,response],async (state,questions)=>{
    const input=JSON.parse(state)
    if (input.instructions) return [1,0,1,0]
    const verdict=state===JSON.stringify(eventContent(response,host))
    if (!verdict) assert.deepEqual(input,eventContent(prompt,host))
    return questions.map(q=>{
      if (verdict) stopQuestions.push(q.instructions)
      const answer=answers.get(q.instructions)
      assert.notEqual(answer,undefined)
      return answer
    })
  },{context:{host,model},blocked})
  assert.equal(result.find(d=>d.id===follow)?.applicable===true,task===1 || repair===1)
  assert.equal(result.find(d=>d.id===fix)?.applicable===true,repair===1)
  // The reply can also open a new feature question for the following turn.
  const expected = [scenarioQuestion(graph.find(r=>r.id==="feature-question")!.match).instructions]
  for (const rule of work) {
    if (rule.id===follow && (task===1 || repair===1) || rule.id===fix && repair===1) {
      expected.push(scenarioQuestion(rule.criteria!.true).instructions,scenarioQuestion(rule.criteria!.false).instructions)
    }
  }
  assert.deepEqual(stopQuestions.sort(),expected.sort())
  assert.deepEqual([...blocked],repair===1 ? [fix] : [])
}
