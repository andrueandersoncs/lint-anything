// Scan only validated Markdown and our own known selector. No desktop,
// transcripts or original checkout are needed for the recorded comparison.
import {Effect} from "effect"
import {parsePolicy} from "../../../src/policy.ts"
import {validateCases} from "../../../learning/examples.ts"
import {project} from "../hosts-project.ts"
import {recorded,live,save} from "../authoring-tree/decision.ts"
import {cases,hosts,selector,definition} from "./cases.ts"
import type {Host} from "../../../session/types.ts"
if(!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const runs = [
  ["pilot/", "4680a0ce32980157f906c61f6149945bd40195f2cbdd8f6d3a5900da4218dd36"],
  ["", "906de466e4fa1928d27bd550cc5cb00b83ab02a886b13f866224dd5d80b053c1"]
] as const
for (const [folder,archive] of runs) await replay(folder,archive)

async function replay(folder:string,archive:string) {
  const directory = import.meta.dir+"/"+folder
  const observations=await Bun.file(directory+"desktop.json").json()
  const ledger=(await Bun.file(directory+"ledger.jsonl").text()).trim().split("\n").map(line=>JSON.parse(line))
  if(!Bun.deepEquals(observations.map((o:any)=>o.host),hosts)) throw Error("Missing desktop")
  const results=[]
  for(const host of hosts){
    const observation=observations.find((o:any)=>o.host===host)
    const {task,pending,stops,rules}=observation
    const batches=ledger.filter(b=>b.host===host)
    const sum=(key:string)=>batches.reduce((n,b)=>n+(b[key]??0),0)
    if(observation.archive!==archive || observation.errors || observation.prompt!==(host!=="codex") ||
      observation.requests!==sum("requests") || observation.tokens!==sum("tokens") ||
      batches.filter(b=>b.kind==="dispute" && b.requests>0).length!==cases.length ||
      batches.some(b=>b.kind==="error") || !batches.some(b=>b.kind==="judge"&&b.requests>0))
      throw Error("Missing or mismatched model evidence "+host)
    if(!task || pending!==0 || !observation.selector || rules.length!==cases.length ||
      stops.length!==2 || !stops[0].blocked || stops[1].blocked || stops.some((s:any)=>s.credit?.length))
      throw Error("Incomplete desktop loop "+host)
    const ask=await recorded("../release/"+folder+host+"-checks")
    const p=await project(host as Host,undefined,ask)
    try{
      p.env.PATH=p.env.BUN_INSTALL+"/bin:"+p.env.PATH
      await Bun.write(p.path(".lint-anything/lib/select.ts"),selector)
      for(const c of cases){
        const r=rules.find((r:any)=>r.name===c.name)
        const policy=await Effect.runPromise(parsePolicy(c.name,r.policy))
        if(policy.select!=="bun .lint-anything/lib/select.ts "+c.path || policy.match || policy.parents || policy.evidence ||
          r.policy===definition(c)|| !r.unchanged || !r.seeded ||
          r.seeded!==batches.filter(b=>b.kind==="seed"&&b.rule===c.name).length ||
          r.attempts!==r.trace.filter((step:string)=>step==="review").length || r.receipts!==1 || !stops[0].findings.includes(c.name))
          throw Error("Changed scope or missing receipt "+host+" "+c.name)
        if(!/^false-positive (replay )+(review rejected )*review activated$/.test(r.trace.join(" ")))throw Error("Review order "+host+" "+r.trace)
        const suite=validateCases(r.suite,r.name)
        if(suite.length<7||!suite.some(e=>e.path===c.path&&e.expect==="pass"&&e.source===c.source+"\n"))
          throw Error("Missing regression case "+host+" "+c.name)
        await Bun.write(p.path(".lint-anything/rules/"+c.name+".md"),r.policy)
      }
      const scans=[]
      for(const arm of ["source","good","bad"] as const){
        for(const c of cases)await Bun.write(p.path(c.path),c[arm]+"\n")
        const proc=Bun.spawn([process.execPath,"--no-env-file","node_modules/.bin/lint-anything"],
          {cwd:p.cwd,env:p.env,stdout:"pipe",stderr:"pipe",timeout:30000})
        const [status,out,err]=await Promise.all([proc.exited,proc.stdout.text(),proc.stderr.text()])
        const log=out+err
        const expected=arm==="bad"?"3 checks: 3 violation, 0 review, 0 inconclusive, 0 pass":"3 checks: 0 violation, 0 review, 0 inconclusive, 3 pass"
        const ok=status===(arm==="bad"?1:0)&&log.includes(expected)&&(arm!=="bad"||cases.every(c=>log.includes(c.name)))
        scans.push({arm,status,ok})
        if(!ok){console.error(host,arm,log);process.exitCode=1}
      }
      results.push({host,scans})
      console.log(host,scans.map(s=>s.ok))
    }finally{await p.close()}
  }
  if(live)save(directory+"scans.json",results)
  else if(!Bun.deepEquals(results,await Bun.file(directory+"scans.json").json()))throw Error("Changed scans")
}
