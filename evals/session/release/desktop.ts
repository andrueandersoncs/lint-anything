// Operator-only. Supply a fresh directory outside any desktop checkout.
import {mkdir,copyFile,appendFile,rm,realpath} from "node:fs/promises"
import {join,resolve} from "node:path"
import {DecisionModel,endpointTarget,type Question} from "../../../src/decision-model.ts"
import {Config,Effect,Result} from "effect"
import {model,url} from "../incremental-plan.ts"
import {pkg} from "../hosts-project.ts"
import {version} from "../../../package.json"
import {cases,hosts,definition,prompt,selector} from "./cases.ts"
if(!Bun.argv[2])throw Error("Choose a new trial directory")
const base=resolve(Bun.argv[2])
await mkdir(base,{mode:0o700})
if(await realpath(base)!==base)throw Error("Use a canonical path")
const archive=resolve("andrueandersoncs-lint-anything-"+version+".tgz")
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const layer=DecisionModel.layerFor(endpointTarget({model,url,token:await Effect.runPromise(Config.Redacted("GEMINI_API_KEY"))}))
const routes=new Map<string,string>()
const sha=(text:string|ArrayBuffer)=>new Bun.CryptoHasher("sha256").update(text).digest("hex")
const log=(data:object)=>appendFile(join(base,"ledger.jsonl"),JSON.stringify({at:Date.now(),...data})+"\n")
let remaining=3000000
const server=Bun.serve({hostname:"127.0.0.1",port:0,maxRequestBodySize:96000,
  async fetch(req){
    const host=routes.get(new URL(req.url).pathname)
    if(!host||req.method!=="POST"||req.headers.has("origin"))return new Response("",{status:404})
    try{
      const {state,questions}=await req.json() as {state:string,questions:Record<string,Question>}
      const entries=Object.entries(questions)
      const input=JSON.stringify({state,questions})
      if(!entries.length||entries.length>64||(remaining-=Buffer.byteLength(input))<0)throw Error("Unexpected batch")
      // Only send the synthetic exercises to Gemini. Silence unrelated discovery.
      const seed=cases.find(c=>state.trim()===c.rule&&entries.every(([,q])=>q.instructions===c.source))
      const dispute=state.startsWith("Reassess the whole item")
      const match=entries.every(([,q])=>q.instructions.startsWith("Match [@"))
      const judgment=entries.every(([,q])=>!q.instructions.includes(" [")&&q.criteria) && !state.startsWith("The following ordered events") && !state.startsWith("Classify")
      const kind=seed?"seed":dispute?"dispute":match?"match":judgment?"judge":"control"
      let scores:number[]=entries.map(()=>seed?0.99:0.01),tokens=0,requests=0
      if(kind!=="seed"&&kind!=="control"){
        if(/\/Users\/|\/private\/var\/|AIza[\w-]{35}|BEGIN PRIVATE KEY/i.test(input))throw Error("Outside fixture")
        const batch=await Effect.runPromise(Effect.gen(function*(){
          const api=yield* DecisionModel
          const values=yield* api.ask("desktop",state,entries.map(([,q])=>q))
          const meter=(yield* api.stats).get("desktop")
          if(!meter||meter.unmetered||!values.every(Result.isSuccess))throw Error("No scores")
          return {scores:values.map(s=>s.success),tokens:meter.inputTokens,requests:meter.requests}
        }).pipe(Effect.provide(layer),Effect.timeout(4900)))
        ;({scores,tokens,requests}=batch)
      }
      await log({host,kind,rule:seed?.name,hash:sha(input),scores,tokens,requests})
      return Response.json({answers:Object.fromEntries(entries.map(([k],i)=>[k,{noul:scores[i]}]))})
    }catch{await log({host,kind:"error"});return new Response("",{status:400})}
  }
})
for(const host of hosts){
  const cwd=join(base,"orchard-"+host)
  await mkdir(cwd)
  const slug="/"+crypto.randomUUID()
  routes.set(slug,host)
  await copyFile(archive,join(cwd,"candidate.tgz"))
  await Bun.write(join(cwd,"package.json"),'{"private":true}\n')
  await Bun.write(join(cwd,".gitignore"),"node_modules/\n.env.local\ncandidate.tgz\n")
  await Bun.write(join(cwd,".env.local"),"LINT_ANYTHING_MODEL=desktop-trial\nLINT_ANYTHING_ENDPOINT="+server.url.origin+slug+"\n")
  const env={HOME:base,PATH:"/usr/bin:/bin"}
  await Bun.$`git init -q`.cwd(cwd).env(env).quiet()
  await Bun.$`${process.execPath} add -d --ignore-scripts ./candidate.tgz`.cwd(cwd).env(env).quiet()
  await Bun.$`${process.execPath} ${pkg}/setup.js ${host}`.cwd(cwd).env(env).quiet()
  for(const path of [".agents/skills",".codex/skills",".claude/skills",pkg+"/skills/lint-anything/SKILL.md",pkg+"/skills/lint-anything/references"])
    await rm(join(cwd,path),{recursive:true,force:true})
  await Bun.write(join(cwd,".lint-anything/lib/select.ts"),selector)
  for(const c of cases){
    await Bun.write(join(cwd,c.path),c.source+"\n")
    await Bun.write(join(cwd,".lint-anything/rules/"+c.name+".md"),definition(c))
  }
  await Bun.$`${process.execPath} --no-env-file -e ${'import {changeTrace} from "./'+pkg+'/timeline/trace-store.ts";changeTrace({action:"capture",enabled:true,days:1})'}`.cwd(cwd).quiet()
}
console.log({base,prompt,archive:sha(await Bun.file(archive).arrayBuffer()),pid:process.pid})
setTimeout(()=>server.stop(true),3600000)
