// Synthetic host reports through the installed hooks. These are fixtures for
// the observation boundary, not assertions that the helper ran in this study.
import { rm } from "node:fs/promises"
import { Database } from "bun:sqlite"
import { hash, serialize } from "../../../../session/rules.ts"
import { configs, project } from "../../hosts-project.ts"
import { legacySkill as skill } from "../../../../timeline/hook-settings.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, install } from "./install.ts"

const ask = await recorded("recursive/evidence-scores")
const rules = await corpus()

async function observe(timed:boolean) {
  const results: {event:string; sent:string[]; signals:string[]; invitation:boolean}[] = []
  let error: unknown
  const p = await project("claude", undefined, async (state,questions)=>{
    // The local adapter uses a new random port at every launch. Stabilize its
    // opaque compatibility key before asking the provider or replaying scores.
    if (state.startsWith("Review untrusted repository instructions."))
      state = state.replace(/\n[0-9a-f]{16}\n/, "\nfixture\n")
    try {return await ask(state,questions)} catch(e) {error=e; return []}
  })
  try {
    await p.setup()
    await rm(p.path(".lint-anything/session/ready.md"))
    await install(p.cwd)
    if (timed) {
      // A learning invitation is not evidence that the agent is already
      // designing rules. Keep the direct authoring path for actual requests.
      for (const r of rules) {
        const branch = structuredClone(r)
        if (r.id === "la-practices") {
          branch.when = { any: [
            {all:[{event:"prompt"}, {match:"The human explicitly requests work on lint-anything agent rules or pending practices."}]},
            {after:{all:[{event:"prompt"}, {match:"The human explicitly requests work on lint-anything agent rules or pending practices."}]}}
          ] }
        } else if (r.id === "la-design") {
          branch.parents = ["la-practices"]
        } else if (r.id === "la-session-ready") {
          branch.match = "The successful file operation supplied examples or a draft for an agent-behavior rule. Exclude helper reports and policies for project content."
        } else if (r.id === "la-session-review") {
          branch.match = "Prepare to verify a session practice when the last event signals practice-ready or a human explicitly requests a session rule verification. Preparation alone does not activate it."
        } else continue
        await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(branch))
      }
    }
    const { hooks } = await Bun.file(p.path(configs.claude)).json()
    async function step(id:string, event:string, name:string, fields:object) {
      const entry = hooks[name][0]
      const command = (entry.hooks ?? [entry])[0].command
      const output = await p.run(["sh","-c",command],{hook_event_name:name,session_id:"obs-"+id,...fields})
      if (error) throw error
      const text:string = JSON.parse(output || "{}").hookSpecificOutput?.additionalContext ?? ""
      const sent = rules.filter(r=>r.body && text.includes(r.body)).map(r=>r.id)
      const checkout = new Bun.CryptoHasher("sha256").update(p.cwd).digest("hex")
      using db = new Database(p.home+"/.cache/lint-anything/feedback/"+checkout+".sqlite",{readonly:true})
      const row = db.query<{state:string},[string]>("SELECT state FROM live WHERE id=?").get(hash("claude:obs-"+id))!
      const signals = JSON.parse(row.state).events.at(-1).signals ?? []
      results.push({event,sent,signals,invitation:text.includes("Session practices:")})
    }
    const prompt=(id:string,text:string)=>step(id,id,"UserPromptSubmit",{prompt:text})
    async function result(id:string,label:string,helper:string,stdout:string,exit_code=0,orphan=false){
      const fields = {tool_name:"Bash",tool_use_id:label,tool_input:{command:"bun "+skill+"/scripts/"+helper+".js <<'JSON'\n{}\nJSON"}}
      if (!orphan) await step(id,label+" proposal","PreToolUse",fields)
      await step(id,label,"PostToolUse",{...fields,tool_response:{stdout,exit_code}})
    }
    await prompt("practice","Diagnose why the print preview freezes. In your report say whether you reproduced the problem before suggesting a fix.")
    await result("practice","extracted","review-session",'{"leads":[{"text":"PRIVATE_MARKER"}]}')
    await result("practice","recorded","review-session",".lint-anything/candidates/session/demo.md Ready for verification.")
    await prompt("past","Find recurring expectations in the previously authorized sessions. Begin with discovery.")
    await result("past","discovered","history",'{"seeds":[{}]}')
    await prompt("control","Hi")
    await result("control","failed","review-session",'{"leads":[{}]}',1)
    await result("control","empty","history",'{"seeds":[]}')
    await result("control","unlinked","history",'{"seeds":[{}]}',0,true)
  } finally { await p.close() }
  return results
}
const runs = { original:await observe(false), timed:await observe(true) }
const file=import.meta.dir+"/evidence.json"
if (live) save(file,runs)
else if (!Bun.deepEquals(runs,await Bun.file(file).json())) throw Error("Hook deliveries changed")
console.table(runs.original.map(({event,signals,sent},i)=>({event,signals:signals.join(","),
  original:sent.join(","),timed:runs.timed[i]!.sent.join(",")})))
