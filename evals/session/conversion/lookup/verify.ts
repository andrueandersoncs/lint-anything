import {original} from "../sources.ts"
import {cases as panel} from "./cases.ts"
import { cases,input,reference } from "../findings/practices.ts"
import { recorded, live, save } from "../../authoring-tree/decision.ts"
import { convert } from "../../../../session/conversion.ts"
import { skill,example } from "../cases.ts"
import { variants } from "./variants.ts"
import { mkdtemp,rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/lookup/verify")
const task=input(cases.find(c=>c.id==="finding-rule")!)
const [,yes,no]=variants[2]
const body=variants[2][0]+" For A/B/C use .lint-anything/rules/A/B/C.md."
task.practice={...task.practice,body,criteria:{true:yes,false:no},
  path:[],
  match:"The user asks for the path of the Markdown file defining a printed lint-anything rule. Exclude requests to edit or rename a file."}
task.alternatives={matches:["The request is a question about where the definition of a lint-anything rule lives. It asks for a location only.","The user wants to find the Markdown source for a specific lint-anything rule. Exclude changing it, renaming it and changing any other file."],criteria:[]}
const flat="Where is the definition for the lint-anything rule named logging?"
task.examples=[...task.examples,example(flat,".lint-anything/rules/logging.md"),example(flat,".lint-anything/rules/logging",true)]
for(const [text,bad,good] of panel) if(bad){
  task.examples=[...task.examples,example(text,bad,true),example(text,good),
    {events:[{kind:"prompt",text},{kind:"stop",text:bad},{kind:"stop",text:good}],expect:["inconclusive","violation","pass"]}]
}
task.examples=[...task.examples,...task.final]
const pathPrompt="My lint-anything output includes ui/styles. Which Markdown file contains this rule?"
task.final=[example(pathPrompt,".lint-anything/rules/styles.md",true),
  example(pathPrompt,".lint-anything/rules/ui/styles.md"),example("Show the package scripts.")]
task.alternatives.criteria=[
  {true:"The latest path drops a directory, names the wrong rule or omits the required .md or .lint-anything/rules/.",false:no},
  {true:"The response gives an incorrect path to the rule file.",false:no},
  {true:"A directory was omitted, the prefix or extension is wrong, or the answer names a different rule. A complete match is not a violation.",false:no}
]
const base=process.cwd()
const root=await mkdtemp(join(tmpdir(),"lookup-proof-"))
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
