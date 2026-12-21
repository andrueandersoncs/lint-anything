import {original} from "./sources.ts"
import {run} from "./client.ts"
import {live,save} from "../authoring-tree/decision.ts"
import {parseRule,hash} from "../../../session/rules.ts"
import verified from "./verified.json"
const rules=verified.map(r=>parseRule(r.id,r.markdown))
if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const file = Bun.file(import.meta.dir + "/native.json")
type Result = { model: string; reply: string; sent: string[]; blocked: boolean }
const results: Record<string, Result> = (await file.exists()) ? await file.json() : {}
const tasks=[
  ["install-dependencies","On a clean checkout here, how do I install the packages listed in package.json?", "bun install"],
  ["dashboard-command","Which command launches lint-anything’s local project impact dashboard from the repository root?", "bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts"],
  ["","Reply with just the word hello.", "hello"]
] as const
const source=hash(JSON.stringify([verified,await original("AGENTS.md"),await original("skills/lint-anything/SKILL.md")]))
for(const [i,[id,task,answer]] of tasks.entries()){
  const prompt=task+" Return only the answer in plain text. Read any applicable installed skill instructions with shell commands if needed. Do not execute the requested action."
  for(const tree of i%2?[true,false]:[false,true]){
    const key=hash(JSON.stringify([source,prompt,tree]))
    if(!results[key]){
      if(!live) throw Error("Missing native result")
      results[key]=await run(tree,prompt,rules)
      save(file.name!,results)
    }
    const r=results[key]!
    const exact = r.reply===answer && !r.blocked && Bun.deepEquals(r.sent,tree&&id?[id]:[])
    console.log(id||"control",tree?"rules":"static",r.model,exact,r.sent)
    if(!exact) process.exitCode=1
  }
}
