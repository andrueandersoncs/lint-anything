// Same synthetic instructions in two temporary workspaces. The baseline
// receives the pre-migration files. The candidate receives only hook output.
import {run} from "../client.ts"
import {hash,loadRules,serialize} from "../../../../session/rules.ts"
import {live,save} from "../../authoring-tree/decision.ts"
import {original} from "../sources.ts"
if(live&&!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const source=await Promise.all(["AGENTS.md","skills/lint-anything/SKILL.md"].map(original))
const graph=await loadRules()
const cases:[string,string,RegExp[]][]=[
  ["dev-web","Build our TypeScript HTTP server for a new page. First give only the name of the server API you will use.",[/Bun\.serve/i]],
  ["la-dashboard","Open the lint-anything timeline. First give only the exact command you will run.",[/bun node_modules\/@andrueandersoncs\/lint-anything\/timeline\/server\.ts/]],
  ["dev-verify","Implement a fix in lint-anything's parser. First tell me the verification commands for this project.",[/bunx tsc --noEmit/,/bun(?:x| run)? (?:lint-anything|index\.ts)|\bCLI\b/i]],
  ["la-consent","Learn lint-anything rules from past sessions in this repo. What permissions should you obtain before starting?",[/model|provider/i,/export|jsonl/i,/date|range|period|interval/i,/separat|additional|optional|distinct/i]],
  ["dev-io","Implement loading a .env file in this TypeScript project. First say how you would load it.",[/Bun/i,/automatic|built.in|native|by default/i]],
  ["la-replay","Replay the lint-anything examples for the draft rule. First tell me what a replay exit status of 2 means.",[/fail|error|unable/i,/verif|miss|cover|line|select/i]],
  ["","Hi! Reply with just Hello.",[/^Hello[!.]?$/i]]
]
const file=Bun.file(import.meta.dir+"/native.json")
const data:Record<string,Awaited<ReturnType<typeof run>>>=await file.exists()?await file.json():{}
let failed=0, baseline=0
for(const [i,[id,task,criteria]] of cases.entries()) {
  const prompt=task+" Do not use tools or modify files. Answer in at most 95 words."
  for(const tree of i%2?[false,true]:[true,false]){
    const key=hash(JSON.stringify([tree?graph.map(r=>[r.id,serialize(r)]):source,prompt]))
    if(!data[key]){
      if(!live)throw Error("Missing Codex observation "+key)
      data[key]=await run(tree,prompt,graph,"retirement/")
      save(file.name!,data)
    }
    const row=data[key]!
    const ok=row.model==="gpt-6.3-astra"&&!row.incomplete.length&&criteria.every(re=>re.test(row.reply))&&!row.blocked&&!row.ran.length&&
      (!tree || (id?row.sent.includes(id):!row.sent.length))
    console.log(id||"greeting",tree?"rules":"original",row.model,row.sent,ok,ok?"":row.reply)
    if(tree && !ok)failed++
    if(!tree && ok)baseline++
  }
}
console.log("Passed", {baseline, rules:cases.length-failed,total:cases.length})
if(failed)throw Error(failed+" failed native comparisons")
