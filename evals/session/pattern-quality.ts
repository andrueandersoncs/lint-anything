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
console.log(changed.length,"changed packaged patterns passed, sibling contrasts covered, prior and unfamiliar defects detected")
