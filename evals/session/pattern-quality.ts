// Synthetic rule definitions only. Run with "live" to obtain missing
// Gemini decisions, otherwise require exact ordered batches offline.
import assert from "node:assert/strict"
import { files } from "../../package.json"
import { checkContrasts, quietReport } from "../../session/replay.ts"
import { changedCases, checkPatterns, patternIssues } from "../../session/patterns.ts"
import { savedSuites } from "../../session/pattern-audit.ts"
import { loadRules, parseRule } from "../../session/rules.ts"
import { recorded, live } from "./authoring-tree/decision.ts"
import { node } from "./contextual-fixture.ts"
import { replayBeforeScenarios } from "./recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ask = await recorded("../pattern-scores")
const previous = "8f47008"
const old = (await Bun.$`git show ${previous+":package.json"}`.quiet()).json()
const before = await Promise.all((old.files as string[]).filter(name=>name.startsWith(".lint-anything/session/"))
  .map(async file=>parseRule(file.split("/").at(-1)!.slice(0,-3),
    (await Bun.$`git show ${previous+":"+file}`.quiet()).text())))
const rules = (await loadRules()).filter(r=>files.includes(".lint-anything/session/"+r.id+".md"))
const changed = changedCases(before,rules)
const report = quietReport()
const prior = before.filter(r=>changed.some(c=>c.id===r.id))
const problems = await patternIssues(before,prior,ask)
for (const id of ["la-author","rule-authoring","rule-false-positive","rule-optimization"])
  assert(problems.some(p=>p.id===id),"Expected structural issue on "+id)
await checkPatterns(before,rules,ask,report)
checkContrasts([],rules,await savedSuites(rules),report)
const remaining = await patternIssues(rules,rules,ask)
assert(!remaining.some(i=>changed.some(r=>r.id===i.id)))
console.log("Other packaged paths flagged by the audit", [...new Set(remaining.map(i=>i.id))])

const examples = [
  node("a","Working with lint-anything rules.","prompt"),
  node("b","Creating a new rule.","prompt",["a"]),
  node("c","The rule concerns agent behavior.","prompt",["b"]),
  node("d","The rule concerns project content.","prompt",["b"]),
  node("e","Changing a rule.","prompt",["a"])
]
assert.deepEqual(await patternIssues(examples,examples,ask),[])
const distinct = [
  node("a","The user asks to review a travel reimbursement.","prompt"),
  node("b","The user asks to submit a travel reimbursement.","prompt")
]
assert.equal((await patternIssues(distinct,distinct,ask)).filter(p=>p.problem.includes("prerequisite")).length,2)
const nested = [
  node("a","Publishing a document.","prompt"),
  node("b","The document is a draft.","prompt",["a"]),
  node("c","The user is publishing a document and it is a memo.","prompt",["a"])
]
const issues = await patternIssues(nested,nested,ask)
assert(issues.some(i=>i.id==="c" && i.problem.includes("inherited")))
assert(!issues.some(i=>i.id==="b"))
// Keep the same subject. Only the presence of a request makes it observable.
// Guard terms and match terms both go through this review. A preference can
// itself be observed if the person expressed it.
for (const [privateClaim,observed] of [
  ["The user wants a development command executed.", "The user asks to run a development command."],
  ["The user prefers a terse report.", "The user says they prefer a terse report."],
  ["The user is unsure whether this is a bug.", "The user asks whether this is a bug."]
] as const) {
  for (const guarded of [false,true]) {
    const make = (text:string) => guarded
      ? {...node("case","","prompt"),when:{match:text}}
      : node("case",text,"prompt")
    await assert.rejects(checkPatterns([],[make(privateClaim)],ask,quietReport()),/private state/)
    await checkPatterns([],[make(observed)],ask,quietReport())
  }
}
// Even a locally accurate candidate must wait if the quality review cannot
// tell whether it assumes facts the event never established.
await assert.rejects(checkPatterns([],[node("case","The user likes the design.","prompt")],
  async (_state,questions)=>questions.map(q=>q.instructions.startsWith("Pattern evidence.") ? 0.5 : 0),
  quietReport()), /may assume a private state/)
console.log(changed.length,"changed packaged patterns passed, sibling contrasts covered, prior and unfamiliar defects detected")
