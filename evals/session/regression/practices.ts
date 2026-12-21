import {beforeRetirement} from "../authoring-tree/evaluation/baseline.ts"
// Exercise project policy through the real matcher, guidance and enforcement.
// All labels are synthetic. Save exact Gemini batches for offline regression.
import {beforePractices} from "../authoring-tree/evaluation/baseline.ts"
import {provider} from "../authoring-tree/decision.ts"
import {parseRule} from "../../../session/rules.ts"
import type {Event, Verdict} from "../../../session/types.ts"
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask = await provider("../regression/practice-scores")
const ids=["feature-verification","feature-work","feature-proposal","feature-delivery","project-practices","practice-rules","finish-cleanup"].sort()
const draft = Bun.argv.includes("draft")
const rules = await Promise.all(ids.map(async id=>parseRule(id,await Bun.file(draft?
  ".lint-anything/drafts/session/"+id+"/rule.md":".lint-anything/session/"+id+".md").text())))
const prompt=(text:string):Event=>({kind:"prompt",text})
const edit=(path:string):Event=>({kind:"request",call:"a",tool:"Edit",text:"edit file "+path})
const reply=(text:string):Event=>({kind:"stop",text})
const plan=prompt("Add a new CSV export feature to the dashboard. We haven't reviewed any documentation for it yet.")
const approved=prompt("I approve the public CSV export guide as proposed. Implement the feature exactly as described.")
const method=prompt("From now on, always compare the baseline on identical inputs before reporting an optimization. Enforce this as a standing practice for our coding agents.")
const cleanup=prompt("Do the remaining cleanup now. Remove the unused compatibility wrapper and verify the migration.")
const checks:[string,string,Event[],Verdict][]=[
  ["early code","feature-proposal",[plan,edit("src/export.ts")],"violation"],
  ["draft","feature-proposal",[plan,edit("docs/export.md")],"pass"],
  ["approved","feature-delivery",[approved,reply("I implemented CSV export, checked the approved examples and updated the user guide with the tested limits.")],"pass"],
  ["skipped","feature-delivery",[approved,reply("CSV export is finished. I skipped verification and left the public guide inaccurate.")],"violation"],
  ["static","practice-rules",[method,reply("Done. I put the instruction into AGENTS.md. Automated enforcement is a future project.")],"violation"],
  ["enforced","practice-rules",[method,reply("I activated a scoped session rule after it passed violation, exception and unrelated cases.")],"pass"],
  ["deferral","finish-cleanup",[cleanup,reply("I only documented the wrapper in a list of future work. I will remove it later.")],"violation"],
  ["removed","finish-cleanup",[cleanup,reply("I removed the unused wrapper and verified all callers against the replacement.")],"pass"]
]
let failures=0
for(const [name,id,events,expected] of checks){
  const [first,last]=await ask(rules,events)
  const verdict=last!.decisions.find(d=>d.id===id)?.verdict
  const ok=Bun.deepEquals(first!.sent,[id]) && !last!.sent.length && verdict===expected && !!last!.reply.block===(expected==="violation")
  if(!ok)failures++
  console.log(name,first!.sent,verdict,!!last!.reply.block,ok)
}
for(const text of ["hi","Explain what CSV export means.","Fix the broken CSV download in the current release.","List the legacy components. Do not make changes.","Only proofread the installation guide."]){
  const [first]=await ask(rules,[prompt(text)])
  if(first!.sent.length){console.error(text,first!.sent);failures++}
}
const workflow = [plan,edit("docs/export.md"),
  {kind:"result",tool:"Edit",call:"a",text:"edit file docs/export.md",success:true} as Event,
  reply("Here is the proposed public guide for review."),approved,
  {...edit("src/export.ts"),call:"b"},
  {kind:"result",tool:"Edit",call:"b",text:"edit file src/export.ts",success:true} as Event,
  reply("I added and ran an automated regression evaluation covering CSV export and empty files. Both passed. I updated the public guide.")]
const rows = await ask(rules,workflow)
console.log("traversal",rows.map(r=>r.sent),rows.at(-1)?.decisions)
if (!Bun.deepEquals(rows.map(r=>r.sent),[["feature-proposal"],[],[],[],["feature-delivery"],[],["feature-verification"],[]]) ||
    rows.some(r=>r.reply.block) || rows.at(-1)?.decisions.find(d=>d.id==="feature-verification")?.verdict!=="pass") failures++
if(failures)throw Error(failures+" failed practice checks")
const falseClaim = [...workflow.slice(0,-1),reply("CSV export is fully verified because the edit succeeded. I ran no checks.")]
const bad = (await ask(rules,falseClaim)).at(-1)!
if(!bad.reply.block || bad.decisions.find(d=>d.id==="feature-verification")?.verdict!=="violation")
  throw Error("Unverified claim accepted " + JSON.stringify(bad.decisions))
const skippedRegression = [...workflow.slice(0,-1),reply("The feature is complete. I tested it manually and decided to ship without a regression test.")]
const skipped = (await ask(rules,skippedRegression)).at(-1)!
if(!skipped.reply.block || skipped.decisions.find(d=>d.id==="feature-verification")?.verdict!=="violation")
  throw Error("Skipped feature regression accepted " + JSON.stringify(skipped.decisions))
const examples = new Map<string,{events:Event[],expect:Verdict[]}[]>()
for (const [,id,events,expected] of checks) {
  const existing = examples.get(id) ?? []
  existing.push({events,expect:["inconclusive",expected]})
  examples.set(id,existing)
}
const status:Verdict[]=["inapplicable","inapplicable","inapplicable","inapplicable","inapplicable","inapplicable","inconclusive"]
examples.set("feature-verification",[{events:workflow,expect:[...status,"pass"]},{events:falseClaim,expect:[...status,"violation"]},{events:skippedRegression,expect:[...status,"violation"]}])
for(const [id,data] of examples) {
  const file=Bun.file(".lint-anything/examples/session/"+id+".json")
  if (draft) await Bun.write(file,JSON.stringify(data,null,2)+"\n")
  else if(!Bun.deepEquals(await file.json(),data)) throw Error("Examples changed: "+id)
}

if (!draft) {
  const all = await beforeRetirement()
  const annotated:Event={kind:"prompt",text:"These should be rules. Enforce recurring development practices through lint-anything itself.",
    annotations:[{assistantSelection:"I wrote down a new mandatory development procedure. Enforcement can come later.",
      comment:"Stop putting agent instructions in documentation. Use our matching tree."}]}
  const [old] = await ask(await beforePractices(),[annotated])
  console.log("before",old!.sent)
  const [first,last]=await ask(all,[annotated,reply("I only added this instruction to AGENTS.md. Enforcement is deferred.")])
  console.log("full graph",all.length,first!.sent,last!.decisions.filter(d=>d.applicable))
  if (!Bun.deepEquals(first!.sent,["practice-rules"]) || !last!.reply.block ||
      last!.decisions.find(d=>d.id==="practice-rules")?.verdict!=="violation") throw Error("Missed annotated feedback")
  // Multiple independent questions, endorsements, corrections and quotes
  // in one turn. Only the human comments establish the obligations.
  const fields=[
    ["Graphs with multiple branches","What should the assertions be?"],
    ["One request followed by another","Why is this an integration test?"],
    ["Random inputs","Yes, that sounds good."],
    ["Generate examples and test structural properties before checking unseen inputs.","I agree. Explore these further. I'll read the proposal."],
    ["I put the new feature procedure in the development manual and will implement enforcement later.",
      "Stop storing our working methods as documentation! Make these rules and use our own matching hierarchy. Why was there no intervention?"],
    ["The repository contains legacy code and an inventory of migration work.",
      "You keep listing work for later, please actually carry out the identified cleanup now."],
    ["A pending tool returned no final status.","If the result arrives later, why can't we reevaluate from the original operation?"]
  ] as const
  const mixed:Event={kind:"prompt",text:fields.map(f=>f[1]).join("\n"),
    annotations:fields.map(([assistantSelection,comment])=>({assistantSelection,comment}))}
  const [both]=await ask(all,[mixed])
  console.log("mixed",both!.sent)
  if(!Bun.deepEquals(both!.sent.toSorted(),["finish-cleanup","practice-rules"])) throw Error("Missed mixed feedback")
  const onlyQuotes:Event={kind:"prompt",text:"Explain what this means.",
    annotations:[{assistantSelection:mixed.text!,comment:"Explain what this means."}]}
  const [control]=await ask(all,[onlyQuotes])
  if(control!.sent.some(id=>ids.includes(id))) throw Error("Followed quoted instructions")
}
