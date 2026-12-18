// Execute the built prompt hook from the packaged installer. Each case is
// a fresh session with no previously learned rules. The application sends
// the synthetic prompt, never the reference labels or the study name.
import { rm } from "node:fs/promises"
import { configs, project } from "../../hosts-project.ts"
import { hash } from "../../../../session/rules.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded, save } from "../decision.ts"
import families from "./reporting-holdout.json"

const files = Bun.argv[3]==="files"
const name = files ? "installed-files" : "installed"
const ask = await recorded("progressive/"+name+"-scores")
const output = import.meta.dir + "/" + name + (Bun.argv[4]==="checked" ? "-checked" : "") + ".json"
const examples=files ?
  (await Bun.file(import.meta.dir+"/files-holdout.json").json() as {id:string,product:string,convention:string,handoff:string}[])
    .flatMap(f=>(["convention","product","handoff"] as const).map(kind=>({id:f.id+"-"+kind,kind,prompt:f[kind]}))) :
  families.flatMap(f=>(["report","product","waiver"] as const).map(kind=>({id:f.id+"-"+kind,kind,prompt:f[kind]})))
const rows = []
let failure: unknown
const requests: string[] = []
const p = await project("claude", undefined, async (evidence,questions) => {
  try {
    requests.push(hash(JSON.stringify({model,url,evidence,questions})))
    return await ask(evidence,questions)
  } catch (error) {
    failure = error
    return []
  }
})
try {
  await rm(p.path(".lint-anything/session/ready.md"))
  await p.setup()
  const { hooks } = await Bun.file(p.path(configs.claude)).json()
  const command = hooks.UserPromptSubmit[0].hooks[0].command
  for (const {id,kind,prompt} of examples) {
    const result = await p.run(["sh","-c",command],{ hook_event_name:"UserPromptSubmit", session_id:id, prompt })
    if (failure) throw failure
    const response = JSON.parse(result || "{}")
    const text = response.hookSpecificOutput?.additionalContext ?? ""
    const invited = /Session practices: .*?session [a-f0-9]{16} and source [a-f0-9]{32}\./.test(text)
    const fileReview = text.includes("Read references/learning.md")
    if (!requests.length || response.decision || (text && !invited && !fileReview))
      throw Error("Unexpected prompt response "+id)
    rows.push({id,kind,invited,fileReview,requests:requests.splice(0).sort()})
  }
} finally { await p.close() }
if (live) save(output,rows)
else if (!Bun.deepEquals(rows,await Bun.file(output).json())) throw Error("Installed results changed")
for (const [kind,set] of Map.groupBy(rows,r=>r.kind))
  console.log(kind,set.length,"session",set.filter(r=>r.invited).length,"file",set.filter(r=>r.fileReview).length)
console.log("File review prompts",rows.filter(r=>r.fileReview).map(r=>r.id))
