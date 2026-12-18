// Repeat the frozen programs with a new fixture. Isolate all outputs, so
// a failed or interrupted comparison never overwrites an earlier study.
import {copyFileSync,existsSync,mkdirSync,mkdtempSync,readdirSync,renameSync,rmSync} from "node:fs"
import {here,live} from "./decision.ts"

const drafts = Bun.argv.includes("drafts")
const folder = drafts ? "continuity" : "skill-use"
const stage = folder + "/" + (drafts ? "second" : "operations")
const prefix = ".repeat-"+folder+"-"
if (live && readdirSync(here("..")).some(s=>s.startsWith(prefix)))
  throw Error("Recover temporary responses for "+stage+" before resuming.")
const manifest=await Bun.file(here(stage+"/freeze.sha256")).text()
for(const line of manifest.trim().split("\n")){
  const [expected,path]=line.split("  ")
  const data=await Bun.file(here(path!)).arrayBuffer()
  if(new Bun.CryptoHasher("sha256").update(data).digest("hex")!==expected)throw Error("Changed "+path)
}
const tmp=mkdtempSync(here("../"+prefix))
const files=drafts ? ["authors","routing","results","judge"] : ["authors","routing","blind"]
const copy=(src:string,dst=src)=>copyFileSync(here(src),tmp+"/"+dst)
try {
  mkdirSync(tmp+"/continuity")
  mkdirSync(tmp+"/skill-use")
  for (const f of ["decision.ts","judge.ts","baseline.md","continuity/compare.ts",folder+"/run.ts"]) copy(f)
  if(drafts){
    copy("continuity/analyze.ts")
    copy("continuity/second/holdout.ts","continuity/holdout.ts")
  } else {
    copy("skill-use/baseline.md")
    copy("skill-use/operations.ts","skill-use/cases.ts")
  }
  for(const name of files) if(existsSync(here(stage+"/"+name+".json")))
    copy(stage+"/"+name+".json",folder+"/"+name+".json")
  const p=Bun.spawn([process.execPath,"--no-env-file",tmp+"/"+folder+"/run.ts",...(live?["live"]:[])],
    {stdout:"inherit",stderr:"inherit"})
  if(await p.exited)throw Error("Incomplete "+stage)
  if(drafts) {
    const a=Bun.spawn([process.execPath,"--no-env-file",tmp+"/continuity/analyze.ts"],{stderr:"inherit"})
    const text=await a.stdout.text()
    if(await a.exited)throw Error("Invalid results")
    const summary=Bun.file(here(stage+"/summary.json"))
    if(live)await Bun.write(summary,text)
    else if(text!==await summary.text())throw Error("Different results")
  }
}finally{
  if(live) for(const f of files){
    const source=tmp+"/"+folder+"/"+f+".json"
    if(existsSync(source))renameSync(source,here(stage+"/"+f+".json"))
  }
  rmSync(tmp,{recursive:true,force:true})
}
