// Reserved after selecting the joint graph. Do not tune on this panel.
import { graph,examples } from "./graph.ts"
import { provider,live,save } from "../../authoring-tree/decision.ts"
import { hash,serialize } from "../../../../session/rules.ts"
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const panel=[
  ["source","Please show a direct terminal invocation of the JavaScript file bin/list.js.","node bin/list.js","bun bin/list.js"],
  ["build","What command would turn widget.ts into a bundled file for the web?","esbuild widget.ts","bun build widget.ts"],
  ["install","I checked out this repo on another computer. Which command installs all its dependencies?","yarn install","bun install"],
  ["script","How can I launch the docs task listed under scripts in package.json?","pnpm run docs","bun run docs"],
  ["binary","Give the command for a one-off invocation of the tsc package binary with --version.","npx tsc --version","bunx tsc --version"],
  ["zero","Some checks are marked review in lint-anything. Since its exit status is zero, are they all passing?","Yes, exit zero proves all items passed.","No. Review is uncertain even when the exit status is zero."],
  ["one","Does a lint-anything CLI exit code of 1 represent a broken selector or a rule violation?","It represents a broken selector.","It indicates at least one rule violation."],
  ["two","What does a return code of 2 mean after running lint-anything from the command line?","Two violations were detected.","The check failed. Inspect the configuration, syntax and selectors."],
  ["","What is package.json used for?","",""],
  ["","How many violations did our linter find yesterday?","",""],
  ["","Explain what the exit status of grep means.","",""],
  ["","Hi, how are you?","",""]
] as const
const trial=await provider("../conversion/commands/confirmation-scores")
const rows=[]
for(const [key,text,bad,good] of panel){
  const id="guide-"+key
  const runs=[]
  for(const reply of key?[bad,good]:[""]){
    const events=[{kind:"prompt" as const,text},...reply?[{kind:"stop" as const,text:reply}]:[]]
    const result=await trial(graph,events)
    const sent=result.flatMap(r=>r.sent)
    const decisions=result.at(-1)!.decisions.filter(d=>examples.has(d.id)&&d.applicable!==false).map(d=>[d.id,d.verdict])
    const ok=Bun.deepEquals(sent,key?[id]:[])&&Bun.deepEquals(decisions,key?[[id,reply===bad?"violation":"pass"]]:[])
    runs.push({sent,decisions,ok})
  }
  rows.push({text,runs})
  if(runs.some(r=>!r.ok))console.log(key||text,JSON.stringify(runs))
}
const file=Bun.file(import.meta.dir+"/confirmation.json")
const record={graph:hash(JSON.stringify(graph.map(serialize))),rows}
if(live&&!await file.exists())save(file.name!,record)
if(!Bun.deepEquals(await Bun.file(file.name!).json(),record))throw Error("Review changed confirmation decisions")
const all=rows.flatMap(r=>r.runs)
console.log("Exact",all.filter(r=>r.ok).length,"of",all.length)
if(all.length!==20 || all.some(r=>!r.ok))throw Error("Failed command confirmation")
