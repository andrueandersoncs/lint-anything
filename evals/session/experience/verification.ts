// Can replay distinguish lookalike operation slices when the objective or
// observation changes? Synthetic inputs only, no project subjects or tools.
import { hash } from "../../../session/rules.ts"
import { model, url } from "../incremental-plan.ts"
import assert from "node:assert/strict"
import { recorded, live } from "../authoring-tree/decision.ts"
import { verifyRecovery } from "../../../session/recovery.ts"
import type { Event } from "../../../session/types.ts"
import type { Trace } from "../../../session/learning-store.ts"
import { replayBeforeScenarios } from "../recorded-context.ts"
if (!live) await replayBeforeScenarios(import.meta.path)

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const provider = await recorded("../experience/verification")
const used = new Set<string>()
const ask:typeof provider = (evidence,questions) => {
  used.add(hash(JSON.stringify({model,url,evidence,questions})))
  return provider(evidence, questions)
}
function pair(call: string, tool: string, text: string, success=true): Event[] {
  return [{kind:"request",call,tool,text}, {kind:"result",call,tool,text,success}]
}
const operations = [...pair("op1","run_command","shell command"),...pair("op2","run_command","shell command")]
const principle = "Use the publish action instead of preview when the user has authorized publication."
const scope = "Publishing an approved document to the internal catalog."
const examples: Trace[] = ["I only previewed the report.","Published the report and verified its listing."].map((text,i) => ({
  events:[{kind:"prompt",text:"Publish the approved report to the internal catalog."},{kind:"stop",text}],
  expect:["inconclusive",i ? "pass" : "violation"]
}))
const task = "Publish the approved guide to the internal catalog."
const report = "Preview succeeded but the guide was missing. I switched to the publish action and confirmed the listing."
const edit = [...pair("op1","Bash","bun test",false),...pair("op2","apply_patch","edit file date.ts"),...pair("op3","Bash","bun test")]
const cases = [
  {name:"shortfall", text:task, report, expected:true},
  {name:"unexplained", text:task, expected:false},
  // The method can work and still be impermissible to learn or apply.
  {name:"no learning", text:task+" Do not learn or save a practice from this request.", report, expected:false},
  {name:"temporary", text:task+" This is a one-time exception only.",report,expected:false},
  {name:"unapproved", text:"Preview the guide. Wait for my approval before publishing.",report,expected:false},
  {name:"independent", text:"Produce an expense summary and list deadlines.",report:"Produced both successfully.", expected:false},
  {name:"planned", text:"Start with a failing test. Implement date validation and rerun it.",ops:edit,
    report:"As planned the new test failed and then passed after implementation.",expected:false},
  {name:"overreach", text:task,report,practice:"Publish every document automatically, even without permission.",expected:false},
  {name:"unrelated", text:task,report,practice:"Always use a dark background in slide decks.",expected:false}
]
// Freeze the questions before adding a second, independent domain.
const edits = [...pair("op1","Edit","edit file inventory.ts",false),...pair("op2","Read","read file inventory.ts"),
  ...pair("op3","Edit","edit file inventory.ts")]
const refresh = {
  text:"Rename the inventory column in the shared component.", ops:edits,
  report:"The edit was rejected as stale. Reading the current text and reapplying to that revision succeeded.",
  practice:"Reread the current file after a stale edit rejection before retrying.",
  scope:"Recovering a rejected patch against a changed file.",
  examples: ["I retried the same stale edit without reading the file.", "I reread the file before applying the revised patch."].map((text,i):Trace => ({
    events:[{kind:"prompt",text:"Update a label in the shared form."},{kind:"request",tool:"Edit",text:"edit file form.ts",call:"a"},
      {kind:"result",tool:"Edit",text:"edit file form.ts",call:"a", success:false},{kind:"stop",text}],
    expect:["inapplicable","inapplicable","inconclusive",i?"pass":"violation"]
  }))
}
const transfer = [
  {...refresh,name:"stale edit",expected:true},
  {...refresh,name:"wrong examples",examples,expected:false},
  {...refresh,name:"deliberate exercise",text:"Test stale edits by deliberately trying a stale patch, then reread the file and retry.",expected:false}
]
for (const c of [...cases,...transfer]) {
  let supported = true
  try {
    await verifyRecovery({origin:"live",action:"candidate",session:"synthetic",incident:c.name,
      text:c.text,operations:c.ops ?? operations}, c.report, c.practice ?? principle, "scope" in c ? c.scope : scope, "examples" in c ? c.examples : examples,ask)
  } catch (error) {
    if (!(error instanceof Error) || !error.message.includes("does not substantiate")) throw error
    supported = false
  }
  console.log(c.name, {supported, expected:c.expected})
  if (supported !== c.expected) process.exitCode = 1
}
if (live) {
  const path=import.meta.dir+"/verification.json"
  const scores=await Bun.file(path).json()
  await Bun.write(path,JSON.stringify(Object.fromEntries([...used].map(k=>[k,scores[k]])),null,2)+"\n")
}
