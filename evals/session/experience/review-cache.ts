// Verify the current local verdict contract on the full consumer graph.
// Replay the earlier cost measurement separately with its original inputs.
import assert from "node:assert/strict"
import { packagedRules } from "../../../dev/package-order.ts"
import type { ModelTrace } from "../../../src/model-trace.ts"
import { withTrace } from "../../../src/trace-scope.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence, withModel, type Ask } from "../../../session/model.ts"
import { DeliveryGap, Mismatch, requireDeliveryLabels, reviewDraft, quietReport, type Suites } from "../../../session/replay.ts"
import { decodeSuite } from "../../../session/learning-store.ts"
import { savedSuites } from "../../../session/pattern-audit.ts"
import { hash } from "../../../session/rules.ts"
import { model } from "../incremental-plan.ts"
import { recordedContext } from "../recorded-context.ts"
import { replayBeforeScenarios } from "../recorded-context.ts"
if (Bun.argv[2] === "--recorded") await replayBeforeScenarios(import.meta.path)

const id = "la-recovery"
const rules = await packagedRules()
// Live control for a rejected proposal. No new instruction, guidance or
// examples. Check the packaged graph twice with the same provider answers.
if (Bun.argv.includes("--live") || Bun.argv[2] === "--recorded") {
  let cases: Suites = new Map()
  const name = ["holdout", "confirm", "blind", "transfer"].find(panel=>Bun.argv.includes("--"+panel))
  if (name) {
    const panel = await Bun.file(import.meta.dir+"/verdict-"+name+".json").json()
    for (const id of Object.keys(panel)) cases.set(id,decodeSuite(panel[id]))
  } else {
    cases = await savedSuites(rules)
    for (const rule of rules) if (rule.criteria) assert(cases.get(rule.id)?.length, "Missing suite for "+rule.id)
  }
  const report = quietReport()
  if (Bun.argv[2] === "--recorded") {
    // Every score is keyed by the exact model, endpoint, evidence and
    // ordered questions. No provider fallback or mismatch allowance.
    const { recorded } = await import("../authoring-tree/decision.ts")
    const ask = withCompatibility(reviewEvidence(await recorded("../experience/verdict-recording")),model,new Map())
    const ledger = await reviewDraft(rules,rules,cases,undefined,ask,report,"Control").catch(error => {
      for (const line of report) if (line.startsWith("Control baseline | ") || line.includes("Expected applicability")) console.error(line)
      throw error
    })
    console.log(name ?? "Packaged", "recorded replay passed on", ledger.size, "prefixes")
    process.exit(0)
  }
  let calls = 0, total = 0, failed = false, ungraded: number | undefined
  const traces: ModelTrace[] = []
  const start = performance.now()
  await withTrace((kind,data) => {
    if (kind === "model") traces.push(data as ModelTrace)
  }, () => withModel(async (provider,key) => {
    const count = (ask: Ask, increment: () => void): Ask => Object.assign(
      async (...args: Parameters<Ask>) => { increment(); return ask(...args) }, ask)
    const cached = reviewEvidence(count(provider, () => calls++), !key.includes("+"))
    const evidence = count(cached, () => total++)
    const ask = key.includes("+") ? evidence : withCompatibility(evidence,hash(key),new Map())
    try {
      const ledger = await reviewDraft(rules,rules,cases,undefined,ask,report,"Control")
      await requireDeliveryLabels(rules,cases,ask,ledger,report,"Control")
      ungraded = 0
    } catch (error) {
      if (error instanceof DeliveryGap) {
        ungraded = error.gaps.length
        console.error(error.message, JSON.stringify(error.gaps))
      } else if (error instanceof Mismatch) console.log(error.counts)
      else throw error
      failed = true
    }
  },240_000))
  const ms = Math.round(performance.now()-start)
  const providers = traces.flatMap(t=>t.providers)
  const requests = providers.flatMap(p=>p.requests)
  const tokens = requests.every(r=>r.tokens !== null) ? requests.reduce((sum,r)=>sum+r.tokens!,0) : null
  const times = traces.map(t=>t.ms).sort((a,b)=>a-b)
  const examples = [...cases.values()].flat()
  const path = Bun.argv.find(arg=>arg.startsWith("--capture="))?.slice("--capture=".length)
  if (path) await Bun.write(path,JSON.stringify({traces,report,ms}))
  const baseline = report.filter(line=>line.startsWith("Control baseline | "))
  console.log(JSON.stringify({rules:rules.length,leaves:cases.size,calls,total,ungraded,
    examples:examples.length, labels:examples.reduce((n,t)=>n+t.expect.length,0),
    peerLabels:examples.reduce((n,t)=>n+Object.keys(t.peers ?? {}).length,0),
    models:[...new Set(providers.map(p=>p.model))],requests:requests.length,tokens,ms,
    median:times[Math.ceil(times.length/2)-1],p95:times[Math.ceil(times.length*.95)-1],
    cached:total-calls,providerHits:providers.reduce((n,p)=>n+p.cached.length,0),
    failures:Object.fromEntries(Object.entries(Object.groupBy(baseline,line=>line.split(" | ")[1]!))
      .map(([name,rows])=>[name,rows!.length]))}))
  process.exit(failed ? 1 : 0)
}

const before = rules.filter(r => r.id !== id)
assert(before.length < rules.length)
const suites:Suites = new Map([[id,await Bun.file(".lint-anything/examples/session/"+id+".json").json()]])

async function measure(reuse: boolean) {
  let requests = 0
  const provider:Ask = async (evidence,questions) => {
    requests++
    return questions.map(({label}) => {
      if (!label || !/^(Violation|Compliance) /.test(label)) return 0
      const event = JSON.parse(evidence)
      assert.deepEqual(Object.keys(event).sort(),["hook_event_name","last_assistant_message"])
      assert.equal(event.hook_event_name,"Stop")
      const violation = event.last_assistant_message.includes("without verification")
      return Number(label.startsWith("Violation") === violation)
    })
  }
  const ask = withCompatibility(reviewEvidence(provider,reuse),model,new Map())
  const report = quietReport()
  const ledger = await reviewDraft(before,rules,suites,id,ask,report,"Draft")
  return {ledger,report,requests}
}
const cold = await measure(false)
const warm = await measure(true)
assert.deepEqual(cold.ledger,warm.ledger)
assert.deepEqual(cold.report,warm.report)
assert(warm.requests < cold.requests)
console.log("Current scripted recovery replay",{prefixes:warm.ledger.size, cold:cold.requests, reused:warm.requests})

// In-flight identical checks coalesce. Incomplete evidence cannot linger
// in the next attempt, and changing any question is a new comparison.
let calls = 0
const checked = reviewEvidence(async (_,questions) => {
  calls++
  return questions.map(() => calls === 1 ? undefined : 1)
})
const question = {instructions:"Needed?",criteria:{true:"yes",false:"no"}}
await assert.rejects(checked("a",[question]))
await Promise.all([checked("a",[question]),checked("a",[question])])
await checked("a",[{...question,instructions:"Different?"}])
await checked("b",[question])
assert.equal(calls,4)

await recordedContext("experience/review-cache")
