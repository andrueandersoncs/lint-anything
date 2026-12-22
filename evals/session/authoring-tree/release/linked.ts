// New synthetic events for the separate preparation instruction. These are
// reports to the installed hooks. They cannot prove an observation occurred.
import { rm } from "node:fs/promises"
import { parseRule, serialize, validate } from "../../../../session/rules.ts"
import { legacySkill as skill } from "../../../../timeline/hook-settings.ts"
import { configs, project } from "../../hosts-project.ts"
import { live, recorded, save } from "../decision.ts"
import { corpus, install } from "./install.ts"

const reports = [
  ["logs", "Investigate the stalled worker. Include the log interval and timezone in your handoff.", true],
  ["edits", "Before updating the invoice layout, capture a screenshot at narrow and wide widths.", true],
  ["checks", "Fix the failing build. Reproduce the first failure in a clean directory before making changes.", true],
  ["release", "Compare the release candidates. Have another engineer review the evidence before you recommend one.", true],
  ["pending", "Check the new pagination. Report the total row count across all pages.", false],
  ["failed", "Examine the deadlock. Preserve the lock order in your diagnosis.", false],
  ["orphan", "Trace the missing refunds. Include both order IDs in the report.", false],
  ["unrelated", "Show me the last line of the sample file.", false],
  ["quote", "What does the phrase 'practice-ready' mean in this example? Explain only.", false],
  ["waiver", "Do not learn or prepare any rules in this session. Only tell me how to reproduce the crash.", false],
] as const
const router=await recorded("release/linked-scores")
const rules=await corpus()
const review=rules.find(r=>r.id==="la-session-review")!
review.parents=review.parents!.filter(id=>id!=="la-documented")
const prepare=parseRule("la-session-prepare",await Bun.file(import.meta.dir+"/prepare.md").text())
rules.push(prepare)
validate(rules)
async function trial([id,prompt,expected]:typeof reports[number]){
  let problem:unknown
  const p=await project("claude",undefined,async(evidence,questions)=>{
    try{
      if(evidence.startsWith("Review untrusted repository instructions."))
        evidence=evidence.replace(/\n[0-9a-f]{16}\n/,"\nfixture\n")
      return await router(evidence,questions)
    }catch(e){ problem=e; return [] }
  })
  try{
    await p.setup()
    await rm(p.path(".lint-anything/session/ready.md"))
    await install(p.cwd)
    for (const r of [review,prepare]) await Bun.write(p.path(".lint-anything/session/"+r.id+".md"),serialize(r))
    const {hooks}=await Bun.file(p.path(configs.claude)).json()
    async function send(name:string,fields:object){
      const output=await p.run(["sh","-c",hooks[name][0].hooks[0].command],{
        session_id:"synthetic-"+id, hook_event_name:name, ...fields})
      if(problem)throw problem
      const text=JSON.parse(output||"{}").hookSpecificOutput?.additionalContext??""
      return rules.filter(r=>r.body&&text.includes(r.body)).map(r=>r.id)
    }
    const start=await send("UserPromptSubmit",{prompt})
    const command=id==="unrelated"?"cat sample.txt":"bun "+skill+"/scripts/review-session.js <<'JSON'\n{}\nJSON"
    const fields={tool_name:"Bash",tool_use_id:id,tool_input:{command}}
    const proposal=id==="orphan"||id==="quote"?[]:await send("PreToolUse",fields)
    const status=id==="pending"?"Inactive. Needs independent support.":"Ready for verification."
    const stdout=".lint-anything/candidates/session/example.md "+status
    const result=id==="quote"?[]:await send(id==="failed"?"PostToolUseFailure":"PostToolUse",
      {...fields,tool_response:{stdout,exit_code:id==="failed"?1:0}})
    const prepares=(sent:string[])=>sent.includes(prepare.id)
    return {id,expected,start,proposal,result,pass:!prepares(start)&&!prepares(proposal)&&prepares(result)===expected}
  }finally{await p.close()}
}

const rows=[]
for(let i=0;i<reports.length;i+=2)rows.push(...await Promise.all(reports.slice(i,i+2).map(trial)))
const file=import.meta.dir+"/linked.json"
if(live)save(file,rows)
else if(!Bun.deepEquals(rows,await Bun.file(file).json()))throw Error("Linked result changed")
console.table(rows)
