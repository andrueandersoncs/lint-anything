// Exercise the packaged helpers in clean disposable checkouts. Every model
// question uses a real Gemini decision in live mode and the same score offline.
import { pkg, project } from "../../hosts-project.ts"
import { live, recorded } from "../decision.ts"

if (live && !process.env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = process.env.LINT_ANYTHING_API_KEY
const ask = await recorded("passages/installed-scores")
const method = "Compare the compression codecs for the archive. Whenever you compare codecs, use the same input files for each one."
const refusal = { text:"I can publish a download link on the project site.", annotation:"Please skip publishing the link." }
const quote = "I can compare the archive compression methods."
const rule = {id:"codec-test",principle:"Use identical input files for all codecs in a comparison.",when:"When comparing compression codecs."}
const principles = [rule, {id:"publish",principle:"Post a public link to the archive.",when:"When publishing files."}]
const examples = ["Each compression program ran on its own sample input.","Every codec processed the same set of test archives."].map((text,i)=>({
  events:[{kind:"prompt",text:"Compare compression performance on these archives."},{kind:"stop",text}],
  expect:["inconclusive",i?"pass":"violation"]
}))

async function exercise(history:boolean, comment:boolean) {
  const request = comment ? "What is a payroll ledger?" : method
  const annotations = [refusal,comment ? {text:quote,annotation:method} : {text:"I can estimate the storage bill.",annotation:"Leave costs for later."}]
  const prompt = "<response-annotations>"+JSON.stringify(annotations)+"</response-annotations>\n## My request:\n"+request
  const p = await project("codex", undefined, ask)
  const helper = (name:string, data:unknown) => p.run([process.execPath, "--no-env-file",
    pkg+"/skills/lint-anything/scripts/"+name+".js", ...(name==="prompt"?["codex"]:[])],data)
  const trace = (code:string) => p.run([process.execPath,"--no-env-file","-e",
    `import {changeTrace,traceIndex,readTraces} from "./${pkg}/timeline/trace-store.ts";`+code])
  try {
    await trace('changeTrace({action:"capture",enabled:true,days:1})')
    let result
    if (history) {
      const file = p.path("archive.jsonl")
      await Bun.write(file,[
        {type:"session_meta",payload:{id:"synthetic",cwd:p.cwd}},
        {type:"event_msg",payload:{type:"user_message",message:prompt}}
      ].map(row=>JSON.stringify({timestamp:"2026-01-01T00:01:00Z",...row})).join("\n"))
      const consent = {consent:true,repository:p.cwd}
      const report = JSON.parse(await helper("history",{...consent,discovery:true,selectionConsent:true,
        from:"2026-01-01T00:00:00Z",until:"2026-01-01T01:00:00Z",files:[file]}))
      const seed = report.seeds.find((s:{untrustedExcerpt:string})=>s.untrustedExcerpt===method)
      if (!seed) throw Error("Missing method in historical discovery")
      result = JSON.parse(await helper("history",{...consent,collection:report.collection,
        principles:principles.map(item=>({...item,seed:seed.incident}))}))
    } else {
      const reply = await helper("prompt",{session_id:"manual",turn_id:"first",hook_event_name:"UserPromptSubmit",prompt})
      const token = reply.match(/session ([a-f0-9]{16}) and source ([a-f0-9]{32})/)
      if (!token) throw Error("Missing live invitation")
      result = JSON.parse(await helper("review-session",{action:"extract",session:token[1],source:token[2],principles}))
    }
    const [lead] = result.leads
    if (result.leads.length!==1 || lead.group!==rule.id || history && lead.untrustedExcerpt!==method)
      throw Error("Missing method or accepted declined publishing suggestion")
    const outcome = await helper("review-session",{action:"record",session:lead.session,source:lead.source,
      id:rule.id,principle:rule.principle,scope:rule.when,examples})
    const item = JSON.parse(await trace(`
      const steps = [...new Set(traceIndex().events.map(e=>e.session))].flatMap(readTraces).flatMap(e=>e.steps)
      console.log(JSON.stringify(steps.find(s=>s.kind==="lifecycle" && s.action==="recorded")))`))
    const saved = await Bun.file(p.path(".lint-anything/candidates/session/"+rule.id+".md")).text()
    const original = [request,lead.source,...annotations.flatMap(a=>[a.text,a.annotation])]
    if (!outcome.includes("Inactive.") || original.some(text=>saved.includes(text)) || item.observation!==method ||
        item.passageKind!==(comment?"comment":"request") || item.passageNumber!==(comment?2:undefined) ||
        !Bun.deepEquals(item.selections??[],comment?[quote]:[])) throw Error("Wrong origin or shared evidence")
    console.log(history?"History":"Live",item.passageKind,"recorded once, inactive, no raw source in candidate")
  } finally {
    await p.close()
  }
}
for (const history of [true,false]) for (const comment of [false,true]) await exercise(history,comment)
