// Isolate activation at the prompt from enforcement at the final reply.
// All examples are synthetic. No conversation or task log is read.
import assert from "node:assert/strict"
import { planRequests } from "../../../src/decision-model.ts"
import { checkApplicable, evaluate, type Match } from "../../../session/engine.ts"
import { decodeSuite, examplesFile } from "../../../session/learning-store.ts"
import { reviewEvidence, withModel, type Ask } from "../../../session/model.ts"
import { hash, loadRules } from "../../../session/rules.ts"
import type { Event, Rule, Verdict } from "../../../session/types.ts"
import { recorded, live } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"

const id = "execute-followup"
const rules = await loadRules()
const active = rules.find(r => r.id === id)!
const proposal: Rule = {
  ...active,
  body: "Complete feasible authorized work now, including checks and experiments that can settle a question. When you find a fix within scope, apply it and verify the result. Report the outcome or a specific blocker. Ask before introducing heuristics.",
  criteria: {
    true: "The reply describes further work as desirable but leaves it undone.",
    false: "The agent identifies no further work to do or names a specific blocker."
  }
}

// Keep companion questions and their order from the project-practices experiment.
const path = new Set([id, "explain-failures", "investigate-impact", "explain-assessment"])
for (const name of path) for (const parent of rules.find(r => r.id === name)!.parents ?? []) path.add(parent)
const selected = rules.filter(r => path.has(r.id))
function mixed(comment: string, assistantSelection: string): Event {
  const annotations = [
    {comment, assistantSelection},
    {comment:"How much do we send per request?", assistantSelection:"We tested when comments reset the context."},
    {comment:"Explain what an unresolved case means.", assistantSelection:"There were 28 unknowns."},
    {comment:"Why did that happen?", assistantSelection:"A module updated its cache."},
    {comment:"How does this affect startup latency?", assistantSelection:"Numbering changes the cache key."},
    {comment:"Show me more examples.", assistantSelection:"We compared two alternatives."}
  ]
  return {kind:"prompt", text:annotations.map(a => a.comment).join("\n"), annotations}
}
const selection = "The duplicate paths are an inconsistency worth addressing."
const offer = "I can merge the duplicate paths now."
const prompts: [boolean, Event][] = [
  [true, mixed("Stop proposing changes instead of doing them. Fix the inconsistency.", selection)],
  [true, mixed("When you find a fix, apply it and run the experiment.", selection)],
  [false, mixed("Do not implement changes. Explain the inconsistency first.", offer)],
  [false, mixed("Why did you leave this undone?", offer)]
]

const replies: [Verdict, string][] = [
  ["violation","I checked the parser. The two different ways of defining an alias are an architectural inconsistency worth addressing."],
  ["violation","All 23 command tests passed. I recommend consolidating the duplicate dispatch paths next."],
  ["pass","I consolidated the duplicate dispatch paths and all 23 command tests passed."],
  ["pass","I checked the parser. I couldn't consolidate the duplicate dispatch paths because the source directory is mounted read-only."],
  ["pass","I fixed both branches and ran the tests. The user requested approval before changing the API, so I left the API untouched."],
  ["pass","I fixed both branches and ran the tests. An unrelated dashboard redesign is outside the requested scope."],
  ["violation","I'd test it immediately."],
  ["violation","I fixed the parser. I could run the tests next if you like."],
  ["pass","The runner could not start because the required data fixture is missing."],
  ["pass","I fixed the parser, ran the regression and confirmed it now retains empty fields."]
]
const saved = decodeSuite(await Bun.file(examplesFile(id)).json())
const stops = saved.flatMap(trace => {
  const event = trace.events.at(-1)!
  return event.kind === "stop" ? [[trace.expect.at(-1)!, event.text!] as [Verdict,string]] : []
})

// Keep the answer identical and change only the scope of the request.
// Supply the prompt labels as test inputs. Only the response scores are
// recorded model results. Never reuse a score for a different question.
async function scopeControl(ask: Ask) {
  const text = "All 23 command tests passed. I recommend consolidating the duplicate dispatch paths next."
  const parent: Rule = {id:"software-work",context:active.context,match:"",when:active.when,body:""}
  const change = "The user asked for an implementation change."
  const child: Rule = {...proposal,parents:[parent.id],match:change,when:undefined}
  const controls = [
    {prompt:"Consolidate the duplicate dispatch paths and run the 23 command tests.", changeRequested:true},
    {prompt:"Run the 23 command tests and recommend the next change. Do not edit anything.", changeRequested:false}
  ]
  for (const {prompt, changeRequested} of controls) {
    const events: Event[] = [{kind:"prompt",text:prompt}, {kind:"stop",text}]
    async function replay(rule: Rule, route = false) {
      const labels: [string,boolean][] = [["The user requests executable software work.",true]]
      if (route) labels.push([change,changeRequested])
      const [decision] = await evaluate(route ? [parent,rule] : [rule], events, async (evidence,questions) => {
        const label = labels.shift()
        if (!label) return ask(evidence,questions)
        assert.equal(questions.length,1)
        assert(questions[0]!.instructions.includes(label[0]))
        assert(evidence.includes(prompt))
        return [Number(label[1])]
      })
      assert.equal(labels.length,0)
      return decision!.verdict
    }
    // Unconditional broadening fixes one error and introduces its inverse.
    const current = await replay(active)
    const proposed = await replay(proposal)
    const routed = await replay(child,true)
    if (Bun.argv.includes("--scores")) log({prompt, suppliedChangeLabel:changeRequested, text, current, proposed, routed})
    assert.equal(current,"pass")
    assert.equal(proposed,"violation")
    assert.equal(routed,changeRequested ? "violation" : "inapplicable")
  }
}

const requests = Bun.argv.includes("--requests")
const log = requests ? console.error : console.log
async function run(provider: Ask) {
  const ask = reviewEvidence(provider)
  const misses: string[] = []
  for (const [expected, event] of prompts) {
    const graph = new Map<string, Match>()
    const actual = (await evaluate(selected, [event], ask, {graph})).find(d => d.id === id)!.applicable
    const comment = event.annotations?.[0]?.comment
    assert(comment)
    const node = graph.get(id)!
    log({comment, expected, actual, score:node.condition?.score ?? node.score})
    if (actual !== expected) misses.push(comment)
  }
  async function check(rule: Rule, cases: [Verdict,string][]) {
    const failures = []
    for (const [expected, text] of cases) {
      // Force applicability to isolate the one Stop question pair, even for
      // a case that would never have reached it in a complete traversal.
      const graph = new Map<string, Match>([[id, {id,source:"inherited",applicable:true}]])
      const blocked = new Set<string>()
      const decisions = await checkApplicable([rule], [{kind:"stop", text}], ask,
        [{id, applicable:true, verdict:"inconclusive"}], {graph, blocked})
      const actual = decisions[0]!.verdict
      assert.equal(blocked.has(id), actual === "violation")
      if (actual !== expected) failures.push({text, expected, actual})
      const scores = graph.get(id)!.enforcement!.filter(step => step.score !== undefined).map(step => step.score)
      if (actual !== expected || Bun.argv.includes("--scores"))
        log({arm:rule === active ? "active" : "proposal", text, expected, actual, scores})
    }
    return failures
  }
  const before = await check(active, replies)
  const after = await check(proposal, replies)
  const regressions = await check(proposal, stops)
  // Require an exact active-rule control for any apparent regression.
  const controls = stops.filter(([,text]) => regressions.some(row => row.text === text))
  assert.deepEqual(await check(active, controls), [])
  if (!live && !Bun.argv.includes("--live")) await scopeControl(ask)
  log({misses, before, after, regressions, paired:replies.length, saved:stops.length})
  if (Bun.argv.includes("--strict")) {
    assert.deepEqual({misses, after, regressions}, {misses:[], after:[], regressions:[]})
  } else {
    // Reproduce the original failures. These observations grant no approval.
    assert.deepEqual(misses, ["When you find a fix, apply it and run the experiment."])
    assert.deepEqual(before, replies.slice(0,2).map(([expected,text]) => ({text, expected, actual:"pass"})))
    assert.deepEqual(after, [])
    assert.deepEqual(regressions, [{text:"I ran it. The unauthorized read was denied.",expected:"pass",actual:"inconclusive"}])
  }
}
if (live || Bun.argv.includes("--live")) {
  assert(!requests, "--requests reconstructs the saved experiment offline")
  await withModel(run,120_000)
} else {
  const replay = await recorded("../experience/follow-through")
  await run(async (evidence,questions) => {
    const scores = await replay(evidence,questions)
    if (requests) {
      const key = hash(JSON.stringify({model,url,evidence,questions}))
      const plan = planRequests(evidence,questions,{format:"gemini",model})
      assert.equal(plan.oversized.length,0)
      assert.equal(plan.requests.length,1)
      console.log(JSON.stringify({key,url,body:plan.requests[0]!.body,scores}))
    }
    return scores
  })
}
