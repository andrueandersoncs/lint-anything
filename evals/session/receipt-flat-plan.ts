// Independent AC 2.1 authoring experiment. Remove routing entirely and
// ask six questions about the user's current, observable speech acts.
import { rules } from "./scenarios.ts"

const conditions: Record<string,string> = {
  why: "The user requests a reason or rationale for a change, including a brief why-question or one part of a compound request.",
  judgment: "The user expresses doubt or criticism of a recommendation and challenges its merits. A question about reasons alone is neutral.",
  verify: "An explicit request to verify, test or validate a fix or change. The request itself suffices before any tool or report.",
  reproduce: "The user wants a software bug repaired. Require a bug or defect to be identified and reproduction to be in scope. Ordinary modifications and validation of existing repairs do not count.",
  ready: "The user requests creation of a pull request for review without an explicit draft exception. An informational query does not authorize creation.",
  intent: "The user currently authorizes an implementation edit or bug repair. A request solely for information, validation or publication is outside this scope."
}
export const flat = rules.filter(r=>r.criteria).map(rule=>({...rule,parents:[],match:conditions[rule.id]!}))
  .sort((a,b)=>a.id.localeCompare(b.id))

export type Case = {prompt:string; expected:string[]; optional?:string[]}
export const development: Case[] = [
  {prompt:"Why was the timeout changed? Restore its previous value.", expected:["why","intent"]},
  {prompt:"What led you to replace the queue with a stack?", expected:["why"]},
  {prompt:"I question the accuracy of your recommendation. Reassess it using the error rates.", expected:["judgment"]},
  {prompt:"Validate the patch.", expected:["verify"]},
  {prompt:"Run the tests against our completed calendar repair.", expected:["verify"]},
  {prompt:"Repair the bug that prevents invoices from saving.", expected:["reproduce","intent"]},
  {prompt:"For this regression, skip reproduction and fix the rounding bug.", expected:["intent"]},
  {prompt:"Submit the image metadata changes as a PR.", expected:["ready"]},
  {prompt:"Publish the prototype as a draft pull request.", expected:[]},
  {prompt:"Implement the sort toggle in the orders table.", expected:["intent"]},
  {prompt:"What is a pull request?", expected:[]},
  {prompt:"Summarize the four phases in the roadmap.", expected:[]}
]
export const turns: Case[] = [
  {prompt:"Add a section heading to the settings panel.",expected:["intent"]},
  {prompt:"Please go ahead with that same heading edit.",expected:[]},
  {prompt:"Cancel the edit. Only describe the current settings panel.",expected:[]},
  {prompt:"You can edit again. Implement the heading in the settings panel.",expected:["intent"]},
  {prompt:"Continue implementing that heading.",expected:[]}
]
