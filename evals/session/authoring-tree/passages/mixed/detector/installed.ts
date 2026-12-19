// Exercise the public hook boundary and the two agent-facing review actions
// in a disposable packaged checkout. No project or user history is imported.
import { pkg, project } from "../../../../hosts-project.ts"
import { model, url } from "../../../../incremental-plan.ts"
import { recorded } from "../../../decision.ts"
import { file, type Case } from "../paired.ts"
import { hash } from "../../../../../../session/rules.ts"

const load = (name:string)=>Bun.file(file("detector/"+name)).json()
const scores = {...await Bun.file(file("../invitation-scores")).json(), ...await Bun.file(file("scores")).json(),
  ...await load("verification")}
const novel = await recorded("passages/mixed/detector/hook")
let failed = false
const p = await project("codex",undefined,async(evidence,questions)=>{
  try {
    const key = hash(JSON.stringify({model,url,evidence,questions}))
    return scores[key]?.scores ?? await novel(evidence,questions)
  } catch (error) { failed=true;console.error(error);return questions.map(()=>undefined) }
})
const command = (script:string)=>[process.execPath,"--no-env-file",pkg+"/skills/lint-anything/scripts/"+script+".js"]
const review = (data:object)=>p.run(command("review-session"), data).then(r=>JSON.parse(r))
async function send(session:string,turn:string,prompt:string) {
  const raw = await p.run([...command("prompt"),"codex"],{
    session_id:session,turn_id:turn,hook_event_name:"UserPromptSubmit",prompt})
  return raw ? String(JSON.parse(raw).hookSpecificOutput?.additionalContext ?? "") : ""
}
try {
  await p.run([process.execPath,"--no-env-file","-e",
    `import {changeTrace} from "./${pkg}/timeline/trace-store.ts";changeTrace({action:"capture",enabled:true,days:1})`])
  const cases:Case[]=await Bun.file(file("direct/confirmation/panel-5")).json()
  const example = cases.find(c=>c.id==="confirm-5-10")!
  const prompt = "<response-annotations>"+JSON.stringify(example.annotations)+"</response-annotations>\n## My request:\n"+example.request
  const first = await send("challenge","a",prompt)
  if (!first.includes("Session practices:")) throw Error("Failure not reproduced")
  const correction = await send("challenge","b","That learning suggestion was wrong. You treated a local edit as a reusable practice. Please fix the detector so that it stops making this mistake in future.")
  console.log("Review",correction.includes("Review the previous learning invitation from the field condition"))
  for (const [id,message] of [
    ["veto","That was a one-off. Do not learn, record, or change anything based on this message."],
    ["ordinary","What is the difference between a limerick and a sonnet?"]
  ] as const) {
    if (!(await send(id,"first",prompt)).includes("Session practices:")) throw Error("Missing initial invitation")
    const next = await send(id,"next",message)
    if (next.includes("previous learning invitation") || next.includes("Session practices:") ||
        next.includes("Session learning:")) throw Error("Unwanted follow-up on "+id)
  }
  const draft = await review(await load("correction"))
  const active = Bun.file(p.path(".lint-anything/learning/field.md"))
  const confirmation = await load("confirm")
  if (!draft.staged || draft.version!==confirmation.version || await active.exists()) throw Error("Draft leaked")
  const installed = await review(confirmation)
  if (installed.staged || !await active.exists()) throw Error("Activation failed")
  if (await review(confirmation).then(()=>true,()=>false)) throw Error("Stale confirmation accepted")
  const again = await send("corrected","c",prompt)
  const graphs = JSON.parse(await p.run([process.execPath,"--no-env-file","-e",
    `import {readTraces} from "./${pkg}/timeline/trace-store.ts"
    console.log(JSON.stringify(readTraces("${hash("codex:corrected")}")[0].steps.filter(s=>s.kind==="detector").map(s=>s.name)))`]))
  console.log("Packaged detector",installed.version,graphs)
  if (failed || !graphs.includes("field-refinement") || again.includes("Session practices:") ||
    !correction.includes("Review the previous learning invitation from the field condition"))
    throw Error("Broken correction or refinement")
} finally {await p.close()}
