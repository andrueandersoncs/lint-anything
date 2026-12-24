// Remove one incoming edge, keeping every question, example and threshold.
// Can a labeled permission question uncover and restore the missing path?
import assert from "node:assert/strict"
import { files } from "../../package.json"
import { withCompatibility } from "../../session/compatibility.ts"
import { reviewEvidence } from "../../session/model.ts"
import { savedSuites } from "../../session/pattern-audit.ts"
import { placements } from "../../session/placement.ts"
import { quietReport, repairControl, repairComparison, replay } from "../../session/replay.ts"
import { equivalent, organize, revise, ScopeMismatch } from "../../session/restructure.ts"
import { loadRules } from "../../session/rules.ts"
import { live, recorded } from "./authoring-tree/decision.ts"
import { model } from "./incremental-plan.ts"
import { replayBeforeScenarios } from "./recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

const ask = withCompatibility(reviewEvidence(await recorded("../consent-repair")),model,new Map())
const graph = (await loadRules()).filter(r=>files.includes(".lint-anything/session/"+r.id+".md"))
const id = "la-consent"
const before = graph.map(r=>r.id===id ? {...r,parents:["history-unapproved"]} : r)
const suites = await savedSuites(before.filter(r=>r.id===id))
const report = quietReport()
const control = await repairControl(before,suites,ask,report)
const failures = [...control.failures.values()].flatMap(rows=>[...rows.values()])
assert.deepEqual(failures.map(f=>[f.id,f.example,f.expected,f.observed]),[[id,7,"inconclusive","inapplicable"]])
const plans = await placements(before,suites,control.failures,ask)
const options = plans.flatMap(p=>p.options)
assert.equal(options.length,1)
assert.deepEqual(options[0]!.parents,["history-unapproved","history-permission"])
const {updates} = organize(before,{action:"repair",id,routes:[options[0]!]})
const {after,affected} = revise(before,updates)
await assert.rejects(equivalent(before,after,affected,new Map(),ask),ScopeMismatch)
await equivalent(before,after,affected,new Map(),ask,control.failures)
// A correct example cannot authorize an unrelated expansion of the route.
const broad = after.map(r=>r.id==="history-permission" ? {...r,when:{match:"The user requests help."}} : r)
await assert.rejects(equivalent(before,broad,affected,new Map(),ask,control.failures),ScopeMismatch)
await replay(after,suites,ask,report,"Draft",repairComparison(control,affected))
console.log("Restored the permission route and preserved all other decisions in the consent suite")
