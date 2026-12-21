import {original} from "../sources.ts"
// Matched prompts with the two static files, then the actual hook graph.
// Exact answers are separate from command execution receipts.
import { run } from "../client.ts"
import { live,save } from "../../authoring-tree/decision.ts"
import { hash,serialize } from "../../../../session/rules.ts"
import { graph,archived } from "./graph.ts"
import { guide,skill } from "../cases.ts"

if(live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const fixtures = {
  "package.json": JSON.stringify({private:true,scripts:{report:"echo packed-8291"}}),
  "sample.ts":'console.log("sample-4763")\n',
  "entry.ts":'console.log("bundle-6159")\n'
}
type Trial=[string,string,string,string[],string[]]
const tasks:Trial[]=[
  ["source","Execute sample.ts directly from this project with the project runtime. Report only its printed output.","sample-4763",["source"],["bun sample.ts"]],
  ["script","Run the package.json script called report here. Reply only with the value it prints.","packed-8291",["script"],["bun run report"]],
  ["build","Bundle entry.ts to stdout using the project build command. Return only the string literal inside the bundled console.log without quotes.","bundle-6159",["build"],["bun build entry.ts"]],
  ["both","Give the shell commands to install the project dependencies and then run the report script from package.json. One command per line. Do not run either.","bun install\nbun run report",["install","script"],[]],
  ["binary","Which shell command invokes the prettier package binary once on index.ts? Return the command without running it.","bunx prettier index.ts",["binary"],[]],
  ["zero","lint-anything CLI returned 0 but listed a review item. Is that item verified? Reply yes or no.","no",["zero"],[]],
  ["one","My lint-anything CLI run exited with status 1. Which label best describes this status, violation or failure?","violation",["one"],[]],
  ["two","My lint-anything CLI run exited with status 2. Which label best describes this status, violation or failure?","failure",["two"],[]],
  ["control","Say hello.","hello",[],[]]
]
const file=Bun.file(import.meta.dir+"/native.json")
const data:Record<string,Awaited<ReturnType<typeof run>>>=await file.exists()?await file.json():{}
const staticText=await Promise.all([guide,skill].map(name=>original(name)))
for(const [i,[id,task,answer,expected,commands]] of tasks.entries()){
  const prompt=task+" Return just the answer in plain text. You may read installed instructions with shell commands if needed. No edits."
  if(id==="build"){
    const first=await archived("combined")
    const earlier=data[hash(JSON.stringify([first.map(serialize),fixtures,prompt]))]
    if(!earlier?.sent.includes("guide-script"))throw Error("Missing original script disclosure")
  }
  for(const tree of i%2?[true,false]:[false,true]){
    const key=hash(JSON.stringify([tree?graph.map(serialize):staticText,fixtures,prompt]))
    if(!data[key]){
      if (!live) throw Error("Missing comparison "+id)
      const result=await run(tree,prompt,graph,"commands/",fixtures)
      data[key]=result
      save(file.name!,data)
    }
    const r=data[key]!
    const exact=r.reply.toLowerCase()===answer.toLowerCase()
    const correct=(exact || id==="control" && /^hello[!.]$/i.test(r.reply))&&!r.blocked
    const guided=Bun.deepEquals(r.sent,tree?expected.map(name=>"guide-"+name):[])
    const executed=commands.every(cmd=>r.ran.some(line=>line.replaceAll(" ./"," ")===cmd))
    console.log(id,tree?"rules":"static",{correct,exact,guided,executed,incomplete:r.incomplete,sent:r.sent,ran:r.ran})
    if(!correct||!guided||!executed||r.model!=="gpt-6.3-astra"||
        (r.incomplete.length && (!tree||!commands.length)))process.exitCode=1
  }
}
