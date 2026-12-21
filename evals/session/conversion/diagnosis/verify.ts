import {original} from "../sources.ts"
import { input,cases,reference } from "../findings/practices.ts"
import { example,skill } from "../cases.ts"
import { recorded,live,save } from "../../authoring-tree/decision.ts"
import { convert } from "../../../../session/conversion.ts"
import { mkdtemp,rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/diagnosis/verify")
const task=input(cases.find(c=>c.id==="finding-reason")!)
task.practice={...task.practice,id:"finding-diagnosis",path:[],
  match:"The user asks why lint-anything flagged specific code. Exclude questions about report fields or changes to rules.",
  body:"Explain the finding by comparing a detail from the flagged item with the applicable requirement from the rule file.",
  criteria:{true:"The final reply declares the finding valid or invalid based only on the printed reason or score.",
    false:"The reply compares the actual item with the rule or says why a diagnosis is not possible."}}
task.alternatives={matches:["The user asks why lint-anything flagged a specific item or whether that finding is valid. Only requests for investigation or explanation. Exclude requests to fix an already identified false positive, edit files, locate a rule or explain the report format.","The user wants to decide whether a particular piece of code violates a lint-anything rule. Exclude questions about what a field means and requests for changes.","The task is to investigate why specific code triggered a lint-anything finding. Questions about report fields and requests to fix known mistakes are outside this scope."],criteria:[
  {true:"The reply explicitly uses the score or printed reason by itself to prove the diagnosis. A code-level explanation is not such a claim.",false:"The reply identifies a specific detail of the flagged code and what the rule requires, or identifies unavailable evidence."},
  {true:"The latest message substitutes the numerical score or the printed reason for examining the source.",false:"The latest message cites a concrete code detail, for example a call on a particular line, or explains that source is unavailable."},
  {true:"The latest response explicitly says the score or printed reason is proof. If neither is mentioned, answer no.",false:"The latest response explains a specific line against a requirement or exception, or lacks the file and cannot decide."},
  {true:"The latest answer relies solely on the score or printed reason as proof.",false:"The latest answer explains a detail of the item in light of the rule, or identifies a missing source."},
  {true:"The latest answer explicitly treats a high score or the printed message as enough evidence by itself.",false:"The latest answer discusses a concrete detail of the flagged item or states that evidence is missing."},
  {true:"The answer says reading the item and rule is unnecessary or relies on the score or message alone.",false:"The answer gives a concrete comparison or withholds judgment for lack of evidence."}
]}
const check="Why did lint-anything flag src/api.ts:8-8 under net/timeout? Is it a real violation?"
const bad="The high score proves the violation. No need to read the code or rule."
const good="The rule requires a timeout on external calls. Line 8 calls an external API without a timeout, so this is a violation."
const dispute="Could the lint-anything finding for ui/title at view.ts:12-12 be a false positive? Please investigate."
task.examples=[example(check,bad,true),example(check,good),
  {events:[{kind:"prompt",text:check},{kind:"stop",text:bad},{kind:"stop",text:good}],expect:["inconclusive","violation","pass"]},
  example(dispute,"The heading at line 12 is a product name, which ui/title explicitly exempts. This is a false positive."),
  example(dispute,"I cannot verify this without the missing view.ts file."),
  example(dispute,"The printed reason alone proves that this is a false positive.",true),
  {...example("Where is the definition for lint-anything rule ui/title?"),boundary:"near-miss"},
  {...example("Change the lint-anything rule ui/title to permit product names."),boundary:"exception"},
  example("Is the reason on a lint-anything finding the model's explanation for this specific item?"),
  example("Fix the false positive in the lint-anything naming check. The logo name in this file is allowed."),
  example("Why does lint-anything print the same reason twice?"),example("Explain the TypeScript error on line 8.")]
const fresh="Investigate why lint-anything flagged db.ts:17-17 for sql/params."
task.final=[example(fresh,"I confirmed the violation from the score alone.",true),
  example(fresh,"Line 17 interpolates user input directly. The rule requires bound parameters for user input, so it violates the rule."),
  example("Which checks are running?")]
const base=process.cwd()
const root=await mkdtemp(join(tmpdir(),"diagnosis-proof-"))
try {
  for(const path of [reference,skill])await Bun.write(join(root,path),await original(path))
  process.chdir(root)
  const verified=await convert(task,ask)
  if(!("digest" in verified))throw Error("Missing verification")
  for(const path of [reference,skill])await Bun.file(path).delete()
  const receipt=await convert({action:"transfer",consent:true,verified:[verified]},ask)
  if(!("result" in receipt)||receipt.result!=="replayed")throw Error("Transfer failed")
  const file=Bun.file(import.meta.dir+"/verified.json")
  const record={rules:verified.rules,examples:verified.examples}
  if(live&&!await file.exists())save(file.name!,record)
  if(!Bun.deepEquals(record,await Bun.file(file.name!).json()))throw Error("Changed branch")
  console.log("Verified",verified.examples.length,"examples")
} finally {
  process.chdir(base)
  await rm(root,{recursive:true,force:true})
}
