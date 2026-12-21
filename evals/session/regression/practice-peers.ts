// Compare the forty-node graph against the last verified graph on the exact
// same conversations. Never substitute a stored score for a changed input.
import { Schema } from "effect"
import { Suite, verifyTraces } from "../../../session/learning-store.ts"
import { replay, quietReport, type Suites } from "../../../session/replay.ts"
import { withCompatibility } from "../../../session/compatibility.ts"
import { hash, serialize } from "../../../session/rules.ts"
import { recorded, here, live } from "../authoring-tree/decision.ts"
import { model, url } from "../incremental-plan.ts"
import { beforePractices, beforeRetirement } from "../authoring-tree/evaluation/baseline.ts"
import type {Rule} from "../../../session/types.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const prior=await beforePractices(), graph=await beforeRetirement()
const additions=graph.filter(r=>!prior.some(p=>p.id===r.id))
const unchanged=graph.filter(r=>!additions.includes(r)).map(r=>r.id==="rule-optimization" ?
  {...r,match:prior.find(p=>p.id===r.id)!.match} : r)
if(!Bun.deepEquals(unchanged.map(serialize),prior.map(serialize))) throw Error("Baseline drift")
const files=["guides/migration/verification","regression/scope-peers","conversion/commands/verification",
  "conversion/commands/peers","conversion/findings/verification","conversion/findings/peers",
  "conversion/lookup/verify","conversion/lookup/peers","conversion/diagnosis/verify","conversion/diagnosis/peers",
  "regression/practice-scores"]
const old=Object.assign({},...await Promise.all(files.map(name=>Bun.file(here("../"+name+".json")).json())))
const ask=await recorded("../regression/practice-peers")
const calls:string[][]=[]
const avoided:string[][]=[]
function meter() {
  const saved:string[]=[]
  avoided.push(saved)
  return (evidence:string,questions:readonly {instructions:string}[])=>{
    if (questions.every(q=>q.instructions.startsWith("Match [")))
      saved.push(hash(JSON.stringify({model,url,evidence,questions})))
  }
}
function review(baseline=false) {
  const keys:string[]=[]
  calls.push(keys)
  return withCompatibility(async(evidence,questions)=>{
    const key=hash(JSON.stringify({model,url,evidence,questions}))
    keys.push(key)
    if(old[key])return old[key].scores
    if(baseline)throw Error("Missing reference "+key)
    return ask(evidence,questions)
  },hash(url+" "+model),new Map())
}
async function examples(rules: Rule[]){
  const result:Suites = new Map()
  for(const {criteria,id} of rules)if(criteria) {
    const suite=Schema.decodeUnknownSync(Suite)(await Bun.file(".lint-anything/examples/session/"+id+".json").json())
    verifyTraces(suite)
    result.set(id,suite)
  }
  return result
}
const cases=await examples(prior), next=await examples(additions)
const report=quietReport()
try {
  const before=await replay(prior,cases,review(true),report,"Baseline",undefined,meter())
  console.log("Reference",prior.length,before.size)
  const added=await replay(graph,next,review(),report,"New rules",undefined,meter())
  console.log("New cases",added.size)
  // These existing prompts explicitly request new product behavior.
  // Expect proposal guidance in addition to every prior instruction.
  for (const text of [
    "Update lint-anything's learning mechanism to recognize withdrawn consent.",
    "Add a React hook for keyboard navigation in the dashboard.",
    "Update lint-anything to count the number of rules in its output.",
    "Modify the CLI to print every passing item.",
    "Change the CLI to show a custom reason for each result."
  ]) {
    const row=before.get(JSON.stringify([{kind:"prompt",text}]))
    if (!row || row.sent.has("feature-proposal")) throw Error("Missing feature control "+text)
    row.sent.add("feature-proposal")
  }
  // These four prompts concern process or implementation, never a file
  // check. Require an actual exclusion wherever the old rule abstained.
  const excluded = new Set([
    "Change the regression evaluator to count timeouts as misses.",
    "Use approved past sessions to draft a rule requiring tests to pass before a fix is declared.",
    "Turn our past database maintenance conversations into a standing rule requiring a successful backup before applying a migration.",
    "Draft a reusable rule from the approved conversations about writing release notes."
  ])
  let exclusions=0
  for (const [key,row] of before) {
    if (!excluded.has(JSON.parse(key)[0].text)) continue
    const id="rule-optimization", d=row.decisions.get(id)
    if (!d || d.applicable!==undefined || d.verdict!=="inconclusive" || d.resolves || row.sent.has(id))
      throw Error("Changed baseline for "+hash(key))
    row.decisions.set(id,{...d,applicable:false,verdict:"inapplicable"})
    exclusions++
  }
  if(exclusions!==10)throw Error("Missing exclusion controls")
  const expanded=await replay(graph,cases,review(),report,"Combined",{before},meter())
  const data={...old,...await Bun.file(import.meta.dir+"/practice-peers.json").json()}
  const rows=calls.map((keys,i)=>{
    const warm=keys.slice()
    for (const key of avoided[i]!) {
      const at=warm.indexOf(key)
      if(at<0) throw Error("Unattributed saving "+key)
      warm.splice(at,1)
    }
    function usage(keys:string[]) {
      const tokens=keys.reduce((n,k)=>n+data[k].tokens,0)
      const requests=keys.reduce((n,k)=>n+data[k].requests,0)
      if(!Number.isSafeInteger(tokens)||!Number.isSafeInteger(requests)||model!=="gemini-decision-2")
        throw Error("Missing usage or rate")
      return {inputUSD:tokens/1e7,tokens,requests}
    }
    return {cold:usage(keys),incremental:usage(warm),saved:usage(avoided[i]!)}
  })
  if (!Bun.deepEquals(rows.map(r=>[r.incremental.tokens,r.saved.tokens]),[[393580,378769],[23473,44257],[467113,456237]]))
    throw Error("Changed cost after reuse. Inspect the paired input tokens.")
  console.log("Checked",expanded.size,"prefixes, 5 new disclosures,",exclusions,"uncertain to excluded",rows)
} finally {
  for(const line of report)if(line.split(" | ").at(-1)!==line.split(" | ").at(-2))console.log(line)
}
