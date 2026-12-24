// These prompts already occurred in other suites. Only the negative labels
// for their peers are new. Keep this independent replay after adding them to the suites.
// Run offline by default, --live to compare, --record to replace observations.
// --strict fails if any negative is unknown, matched or disclosed.
import assert from "node:assert/strict"
import { planSessionRequests } from "../../../src/decision-model.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence, withModel, type Ask } from "../../../session/model.ts"
import { baselineFor, type Suites } from "../../../session/replay.ts"
import { loadRules } from "../../../session/rules.ts"
import { save } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"
import cases from "./peer-transfer.json"
import { replayBeforeScenarios } from "../recorded-context.ts"
if (!Bun.argv.includes("--live") && !Bun.argv.includes("--record")) await replayBeforeScenarios(import.meta.path)

const target = {model,format:"gemini"} as const
const path = import.meta.dir+"/peer-transfer-recording.json"
const recording = Bun.argv.includes("--record")
const live = recording || Bun.argv.includes("--live")
type Observation = {rule:string; actual:boolean|"unknown"; sent:string[]}
type Recording = {scores:Record<string,number[]>; observations:Observation[]}
const saved:Recording = live ? {scores:{},observations:[]} : await Bun.file(path).json()
const graph = await loadRules()
const suites:Suites = new Map()
for (const {rule,prompt,expected} of cases) {
  assert.equal(expected,false)
  assert(graph.some(r=>r.id===rule && r.criteria), "Missing instruction "+rule)
  suites.set(rule,[...(suites.get(rule) ?? []),{events:[{kind:"prompt",text:prompt}], expect:["inapplicable"]}])
}

async function evaluate(provider?:Ask) {
  const used = new Set<string>()
  const ask:Ask = async (state,questions)=>{
    // Bind each answer to the provider, event, exact question order and
    // serialized batch boundaries, including any padding.
    const plan = planSessionRequests(state,questions,target)
    assert.equal(plan.oversized.length,0)
    const key = new Bun.CryptoHasher("sha256")
      .update(JSON.stringify([url,model,...plan.requests.map(r=>r.body)])).digest("hex")
    used.add(key)
    const scores = provider ? await provider(state,questions) : saved.scores[key]
    assert(scores && scores.length===questions.length,"Missing decision batch "+key)
    assert(scores.every((n):n is number=>typeof n==="number" && n>=0 && n<=1))
    if (provider) saved.scores[key]=scores
    return scores
  }
  ask.model = target
  const ledger = await baselineFor(graph,suites,withCompatibility(reviewEvidence(ask),model,new Map()))
  assert.equal(ledger.size,cases.length)
  assert.equal(used.size,Object.keys(saved.scores).length)
  const counts = {false:0,true:0,unknown:0}
  const observations:Observation[] = []
  let disclosed=0,changed=0
  for (const {rule,prompt,previousGuidance} of cases) {
    const row = ledger.get(JSON.stringify([{kind:"prompt",text:prompt}]))!
    const decision = row.decisions.get(rule)
    assert(decision,rule)
    const actual = decision.applicable ?? "unknown"
    const sent = [...row.sent].sort()
    const added = sent.filter(id=>!previousGuidance.includes(id))
    const removed = previousGuidance.filter(id=>!row.sent.has(id))
    counts[actual==="unknown"?"unknown":actual?"true":"false"]++
    if (row.sent.has(rule)) disclosed++
    if (added.length || removed.length) changed++
    observations.push({rule,actual,sent})
    console.log(JSON.stringify({rule,prompt,actual,added,removed}))
  }
  console.log({nodes:graph.length,batches:used.size,counts,disclosed,changed})
  if (recording) save(path,{scores:Object.fromEntries(Object.entries(saved.scores).sort()),observations})
  else if (!live) assert.deepEqual(observations,saved.observations)
  if (Bun.argv.includes("--strict")) assert.equal(counts.true+counts.unknown+disclosed,0)
}
if (live) {
  assert.equal(process.env.LINT_ANYTHING_MODEL,model)
  assert.equal(process.env.LINT_ANYTHING_ENDPOINT,url)
  assert(!process.env.LINT_ANYTHING_SECONDARY_MODEL)
  await withModel(provider=>evaluate(provider),120000)
} else await evaluate()
