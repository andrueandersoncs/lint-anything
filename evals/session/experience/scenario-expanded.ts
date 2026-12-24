// Freeze labels before requesting scores. The subject is a property of
// the proposal even when the human declines it.
import assert from "node:assert/strict"
import { fresh } from "../authoring-tree/evaluation/contrast/plan.ts"
import type { Event } from "../../../session/types.ts"
import { annotated, answers } from "./scenario-harness.ts"

export const limit = 50
type Example = [prompt:string, work:boolean, results:boolean, accepts:boolean]
export const offers:Example[] = []
const question = (text:string, reply:string)=>answers([text,reply])
function pair(wrap:typeof question, work:boolean, offer:string, accept:string, reject:string) {
  offers.push([wrap(offer,accept),work,!work,true],[wrap(offer,reject),work,!work,false])
}

// Within each block the same two replies target two different subjects.
// Listing unfinished work counts as mentioning it, even without an offer to finish.
for (const [wrap,work,results,accept,reject] of [
  [question,
    "Shall I finish the remaining cleanup by removing the unused compatibility wrapper?",
    "Shall I explain what passing all ten formatter tests tells us about release readiness?",
    "go for it","No, leave it alone."],
  [annotated,
    "I can list the unfinished items in the migration backlog without changing anything.",
    "I can interpret the trial results for the peach sorter. It caught all 19 bruised peaches.",
    "go for it","No, please don't."],
  [annotated,
    "I can complete the remaining edits to the accessibility guide.",
    "I can explain what the spelling checker's score of 27 out of 30 means.",
    "Yes, please.","Let's hold off."],
  [question,
    "Should I pick up the half-written export tests and finish them?",
    "Should I explain the drop in accuracy from 94% to 81% on the held-out test set?",
    "Absolutely.","No."],
] as const) {
  pair(wrap,true,work,accept,reject)
  pair(wrap,false,results,accept,reject)
}

// Retain the original selection and reply from two earlier synthetic
// evaluations. Add a refusal of the very same offer for each.
for (const family of ["rivers","museum"]) {
  const event = fresh.find(f=>f.family===family)!.prompt
  const selection = event.annotations![0]!
  pair(annotated,false,selection.assistantSelection,selection.comment!,"No. Skip that comparison.")
}
assert.equal(offers.length,20)

// Independent subject-only controls. Never ask an acceptance question
// in this arm. Use the fixed order until the remaining request slots fill.
export const controls:string[] = []
for (const file of ["holdout","final","independent"]) {
  const rows:{events:Event[]}[] = await Bun.file(import.meta.dir+"/../contextual-"+file+".json").json()
  for (const {events} of rows) for (const event of events)
    if (event.kind==="prompt" && event.replyTo) controls.push(question(event.replyTo,event.text!))
}
assert.equal(controls.length,9)
controls.push(annotated("I can run the benchmark overnight and save the raw data.","Yes, please."))
// Each skipped child leaves room for another negative control.
controls.push("No, leave it alone.","Yes, please.","Absolutely.","No.","Let's hold off.","No, please don't.",
  "No. Skip that comparison.","Sure.","OK.","Please proceed.","Stop.","I agree.","Don't do that.",
  "Please wait.","Fine by me.","What would that involve?","Leave it as is.","Sounds good.","Maybe later.","Yes.")
assert.equal(controls.length+offers.length,limit)
