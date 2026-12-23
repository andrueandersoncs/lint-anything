// Reproduction from the first rejected live draft. Keep the agent's
// exact words. Test scope separately from the effect on unrelated branches.
import assert from "node:assert/strict"
import { files } from "../../../package.json"
import { withCompatibility } from "../../../session/compatibility.ts"
import { reviewEvidence } from "../../../session/model.ts"
import { quietReport, reviewDraft, timely, verifyFresh, type Suites } from "../../../session/replay.ts"
import { revise } from "../../../session/restructure.ts"
import { conditionPath, hash, loadRules, parseRule } from "../../../session/rules.ts"
import { recorded, live } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"
import { recordedContext } from "../recorded-context.ts"

if (!live) await recordedContext("experience/draft")

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const provider = await recorded("../experience/draft-scores")
const scores = await Bun.file(import.meta.dir+"/../contextual-project-scores.json").json()
function review(keys:string[] = []) {
  return withCompatibility(reviewEvidence(async (evidence,questions) => {
    const key = hash(JSON.stringify({model,url,evidence,questions}))
    keys.push(key)
    return scores[key]?.scores ?? provider(evidence,questions)
  }), model, new Map())
}
const ask = review()
const original:string[] = [], revised:string[] = []

const before = (await loadRules()).filter(r=>files.includes(".lint-anything/session/"+r.id+".md"))
const {id,rule,path,examples,boundaries,quiet,final} = await Bun.file(import.meta.dir+"/draft.json").json()
const leaf = parseRule(id,rule)
const {rules,parents} = conditionPath(path,leaf.parents)
assert.deepEqual(parents,conditionPath(path).parents)
const updates = [{...leaf,parents},...rules]
const {after} = revise(before,updates)
const support:Suites = new Map([[id,examples]])
timely(await reviewDraft([],updates,support,id,ask,quietReport(),"Draft"),id,examples)

const suites:Suites = new Map()
for (const r of before) if (r.criteria)
  suites.set(r.id,await Bun.file(".lint-anything/examples/session/"+r.id+".json").json())
suites.set(id,[...quiet,...examples,...boundaries])
verifyFresh(suites,final)
const report = quietReport()
await assert.rejects(reviewDraft(before,after,suites,id,review(original),report,"Draft"),/unexpected prefix decisions/)
const changed = report.filter(x=>x.includes(" | Preserve "))
const unknown = report.filter(x=>x.endsWith(" | unknown"))
const isolated = quietReport()
try {
  await reviewDraft([],updates,new Map([[id,boundaries]]),id,ask,isolated,"Draft")
} catch (error) {
  assert.match(String(error),/unexpected prefix decisions/)
}
assert.equal(changed.length,29)
assert.equal(unknown.length,2)
assert.deepEqual(unknown,isolated)
console.log("Reproduced", changed.length, "peer changes and", unknown.length, "uncertain boundaries, including in isolation")

// Controlled follow-up. Reuse the agent's exact first question as an
// observable entry condition. The second question then sees only that case.
// Preserve the recorded guard ID and encoding. New paths now always
// compile to a match, even if submitted by an older authoring client.
assert.equal(rules.length,1)
const historical = {...rules[0]!,id:"condition-dad6c7329c886c61",match:"",when:{match:rules[0]!.match}}
const guarded = {rules:[historical],parents:[historical.id]}
const alternative = revise(before,[{...leaf,parents:guarded.parents}, ...guarded.rules]).after
const result = await reviewDraft(before,alternative,suites,id,review(revised),quietReport(),"Guarded")
timely(result,id,suites.get(id)!)
const fresh = await reviewDraft(before,alternative,new Map([[id,final]]),id,ask,quietReport(),"Final")
timely(fresh,id,final)
assert.equal(result.size,212)
assert.equal(fresh.size,3)
console.log("Entry condition preserved the full graph across",result.size,"development and",fresh.size,"final prefixes")

// Compare the same development suite, excluding the separate final pair.
const recordedScores = await Bun.file(import.meta.dir+"/draft-scores.json").json()
for (const [name,keys] of Object.entries({original,revised})) {
  const cost = keys.map(k=>scores[k] ?? recordedScores[k])
  console.log(name,{requests:cost.reduce((n,c)=>n+c.requests,0), tokens:cost.reduce((n,c)=>n+c.tokens,0)})
}
