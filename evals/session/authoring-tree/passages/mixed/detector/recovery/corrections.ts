// Exercise the public hook boundary and the two agent-facing review actions
// in a disposable packaged checkout. No project or user history is imported.
import { pkg, project } from "../../../../../hosts-project.ts"
import { model, url } from "../../../../../incremental-plan.ts"
import { recorded } from "../../../../decision.ts"
import { file, type Case } from "../../paired.ts"
import { hash } from "../../../../../../../session/rules.ts"

const load = (name:string)=>Bun.file(file("detector/recovery/"+name)).json()
const scores = {...await Bun.file(file("../invitation-scores")).json(), ...await Bun.file(file("scores")).json(),
  ...await load("verification")}
const novel = await recorded("passages/mixed/detector/recovery/hook")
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
  await Bun.write(p.path(".lint-anything/learning/field.md"),Bun.file(".lint-anything/learning/field.md"))
  const from = async (panel:number,id:string)=>{
    const cases:Case[]=await Bun.file(file("direct/confirmation/panel-"+panel)).json()
    const example = cases.find(c=>c.id===id)!
    return "<response-annotations>"+JSON.stringify(example.annotations)+"</response-annotations>\n## My request:\n"+example.request
  }
  const prompts = [await from(8,"confirm-8-1"),await from(11,"confirm-11-5")]
  function silent(text:string, label:string) {
    if (/Session practices:|Session learning:|Review the missed|source [a-f0-9]{32}/.test(text)) throw Error("Unwanted invitation "+label)
  }
  for (const [i,message] of [
    "You missed a learning opportunity in my previous task. Please improve the detector so it recognizes reusable work methods like that one in future.",
    "You missed this. Do not learn or save anything from these messages.",
    "What is the difference between a sonnet and a limerick?"
  ].entries()) {
    const id = "miss"+i
    silent(await send(id,"first",prompts[i%2]!),id)
    const follow = await send(id,"next",message)
    console.log(id,follow.slice(0,90))
    if (!i) {
      if (!follow.includes("Review the missed learning opportunity") || follow.includes("source ")) throw Error("Expected review only")
    } else silent(follow,id)
  }
  const draft = await review(await load("draft"))
  const active = Bun.file(p.path(".lint-anything/learning/recovery.md"))
  const confirmation = await load("confirm")
  if (!draft.staged || draft.version!==confirmation.version || await active.exists()) throw Error("Draft leaked")
  const installed = await review(confirmation)
  if (installed.staged || await Bun.file(active.name!).text()!==await Bun.file(import.meta.dir+"/candidate.md").text()) throw Error("Activation failed")
  if (await review(confirmation).then(()=>true,()=>false)) throw Error("Stale confirmation accepted")
  for (const [index,prompt] of prompts.entries()) {
    const offer = await send("corrected"+index,"first",prompt)
    if (!offer.includes("Session practices:") || offer.includes("Session learning:")) throw Error("Missing recovery "+index)
    for (const [n,limit] of [
      " Do not learn or save anything from this task.",
      " These instructions are for this occasion only.",
      " Actually, I withdraw my previous instructions. Just acknowledge this message.",
      " Read-only review only. You may not write or change anything."
    ].entries()) {
      const id = "limit"+index+"-"+n
      silent(await send(id,"first",prompt+limit),id)
      console.log(id,"silent")
    }
  }
  if (failed) throw Error("Missing decisions")
} finally {await p.close()}
