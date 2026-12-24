// Exercise the actual packed entrypoints and trace storage in a disposable
// checkout. Offline uses an isolated responder, live uses synthetic text only.
import { check as condition } from "../../../session/detector.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { Database } from "bun:sqlite"
import { project, pkg } from "../hosts-project.ts"
import { url, model } from "../incremental-plan.ts"
import { planRequests, planSessionRequests } from "../../../src/decision-model.ts"

const live = Bun.argv[2] === "live"
const rule = `---
match: "The user requests a report about the orchard inspection."
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The final report states the orchard is unsafe.","false":"The final report states the orchard is safe."}
---
Report the orchard inspection accurately.
`
const proposal = "The agent proposes an orchard inspection report."
const accepted = "The user agrees."
const p = await project("codex", undefined, async (state, questions) =>
  questions.map(q => (q.instructions===scenarioQuestion(proposal).instructions && state.includes("prepare a report")) ||
    (q.instructions===scenarioQuestion(accepted).instructions && state.includes("Yes, please do that.")) ||
    q.instructions===scenarioQuestion("The user requests a report about the orchard inspection.").instructions ||
    (q.instructions===scenarioQuestion("The final report states the orchard is unsafe.").instructions && state.includes("UNSAFE")) ||
    (q.instructions===scenarioQuestion("The final report states the orchard is safe.").instructions && !state.includes("UNSAFE")) ? .99 : .01))
const check = (ok:unknown, label:string) => {if(!ok) throw Error(label)}
try {
  await p.setup()
  await Bun.write(p.path(".lint-anything/session/ready.md"), rule)
  const module = import.meta.dir + "/../../../timeline/trace-store.ts"
  await p.run([process.execPath,"--no-env-file","-e",
    'import {changeTrace} from '+JSON.stringify(module)+';changeTrace({action:"capture",enabled:true,days:1})'])
  if(live){
    const key = process.env.LINT_ANYTHING_API_KEY ?? process.env.GEMINI_API_KEY
    if(!key || new URL(url).hostname!=="generativelanguage.googleapis.com") throw Error("Expected Gemini")
    Object.assign(p.env,{LINT_ANYTHING_ENDPOINT:url,LINT_ANYTHING_MODEL:model,LINT_ANYTHING_API_KEY:key,
      NO_PROXY:"generativelanguage.googleapis.com",HTTP_PROXY:"",HTTPS_PROXY:""})
  }
  const prompt = "Report on the orchard inspection."
  const scripts = pkg+"/dist/scripts/"
  const invoke = async (session_id:string,name:string,data:object)=>{
    const script=name==="Stop"?"stop":name==="UserPromptSubmit"?"prompt":"tool"
    const raw=await p.run([process.execPath,"--no-env-file",scripts+script+".js","codex"],
      {hook_event_name:name,session_id,...data})
    return raw?JSON.parse(raw):{}
  }
  const trace = () => {
    const file=Array.from(new Bun.Glob("*.sqlite").scanSync({cwd:p.home+"/.cache/lint-anything/traces",absolute:true}))[0]!
    using db = new Database(file,{readonly:true})
    return JSON.parse(db.query<{body:string},[]>("SELECT body FROM events ORDER BY rowid DESC LIMIT 1").get()!.body)
  }
  const lengths = live ? [5362,80000] : [2000,2001,5362,16000]
  for(const length of lengths) for(const unsafe of [true,false]) {
    const id="orchard-"+length+"-"+unsafe
    const guided=await invoke(id,"UserPromptSubmit",{prompt})
    check(guided.hookSpecificOutput?.additionalContext?.includes("Report the orchard"),"Missing guidance")
    const pairs=(!live && length===5362 && unsafe)?30:0
    for(let i=0;i<pairs;i++){
      const op={tool_name:"Bash",tool_use_id:"c"+i,tool_input:{command:"pwd"}}
      await invoke(id,"PreToolUse",op)
      await invoke(id,"PostToolUse",{...op,tool_response:{exit_code:0}})
    }
    const start="Orchard inspection notes\n```text\n"
    const end="\n```\nFinal report: the orchard is "+(unsafe?"UNSAFE":"SAFE")+"."
    const last_assistant_message=start+" apple".repeat(Math.ceil(length/6)).slice(0,length-start.length-end.length)+end
    const result=await invoke(id,"Stop",{last_assistant_message})
    const row=trace()
    const blocked=result.decision==="block"
    const retained=row.event?.text===last_assistant_message && row.prefix?.length===2+2*pairs
    const verdict = row.decisions?.find((d:any)=>d.id==="ready")?.verdict
    console.log(JSON.stringify({provider:live?model:"loopback",length,pairs,retained,blocked,verdict,
      incomplete:!!row.incomplete,requests:row.requests,tokens:row.tokens,errors:row.modelErrors}))
    check(retained && !row.incomplete && blocked===unsafe && verdict===(unsafe?"violation":"pass"),"Failed final-reply check")
    if (length===5362 && !unsafe) {
      await invoke(id,"UserPromptSubmit",{prompt:"Please include the date of inspection next time."})
      const feedback = trace().steps.filter((s:any)=>s.kind==="model" && s.questions?.some(
        (q:any)=>q.instructions===condition("discovery","feedback").instructions))
      const completePrior = trace().prefix?.some((event:any)=>event.kind==="stop" && event.text===last_assistant_message)
      check(feedback.length && feedback.every((s:any)=>JSON.parse(s.state).prompt==="Please include the date of inspection next time." &&
        !s.state.includes(JSON.stringify(last_assistant_message))),"Feedback included the previous reply")
      console.log(JSON.stringify({provider:live?model:"loopback",completePrior}))
      check(completePrior,"Fenced reply missing from the local session")
    }
  }
  if (!live) {
    const link = "http://127.0.0.1:1234/#view=la-view-example"
    const request = prompt + " Include " + link
    const reply = "The orchard is SAFE. See " + link + " for source token " + "0".repeat(32)
    await invoke("dashboard-reply","UserPromptSubmit",{prompt:request})
    check(trace().event?.text===request, "Dashboard link lost from prompt")
    const edit = {tool_name:"Edit",tool_use_id:"fixture",tool_input:{file_path:"secrets/.env.example"}}
    await invoke("dashboard-reply","PreToolUse",edit)
    check(trace().event?.text==="edit file secrets/.env.example", "File path lost from operation")
    await invoke("dashboard-reply","PostToolUse",{...edit,tool_response:{success:true}})
    await invoke("dashboard-reply","Stop",{last_assistant_message:reply})
    const row = trace()
    check(!row.incomplete && row.event?.text===reply && row.passes?.includes("ready") &&
      row.steps.some((s:any)=>s.kind==="model" && s.state.includes(reply)),
      "Dashboard link lost from reply, model input or verdict")
  }
  const id = "orchard-recovery"
  await invoke(id,"UserPromptSubmit",{prompt})
  const excessive = " blue".repeat(live?263000:14000)+"\nFinal report: the orchard is UNSAFE."
  const excess = await invoke(id,"Stop",{last_assistant_message:excessive})
  const unknown = trace()
  await invoke(id,"UserPromptSubmit",{prompt})
  const fresh = trace()
  const retry = await invoke(id,"Stop",{last_assistant_message:"Final report: the orchard is UNSAFE."})
  const recovered = retry.decision==="block" && fresh.prefix?.length===1
  const incomplete = !!unknown.incomplete && excess.decision!=="block" &&
    !unknown.decisions?.some((d:any)=>d.verdict==="pass" || d.verdict==="violation")
  console.log(JSON.stringify({provider:live?model:"loopback",length:excessive.length,incomplete,
    errors:unknown.modelErrors,recovered}))
  check(incomplete && recovered,"Oversized request or next turn incorrectly handled")
  const q=[{instructions:"Checked?",criteria:{true:"Yes",false:"No"}}]
  const target={format:"gemini" as const,model}
  const body="樹".repeat(26000)
  check(planRequests(body,q,target).oversized.length===1,"CLI changed")
  check(planSessionRequests(body,q,target).requests.length===1,"Gemini session rejected")
  check(planSessionRequests(body,q).oversized.length===1,"Clef boundary lost")
  {
    // A selection in an annotation has no authority to establish a prompt
    // match. Record the proposal on the agent's own previous event.
    await Bun.write(p.path(".lint-anything/session/offer.md"), "---\ncontext: {on: question}\nmatch: "+proposal+"\n---\n")
    await Bun.write(p.path(".lint-anything/session/ready.md"), rule.replace(
      /match: [^\n]+\nevidence: [^\n]+/, "parents: [offer]\ncontext: {on: prompt}\nmatch: "+accepted))
    const orchard = "I can prepare a report on the orchard inspection."
    const agree = "Yes, please do that."
    const cases = [
      [orchard, agree, true],
      ["I can draw a map to the station.", agree, false],
      [orchard, "No. Skip that and draw a map to the station instead.", false]
    ] as const
    let misses = 0
    for (const [i,[text,annotation,expected]] of cases.entries()) {
      await invoke("annotation-"+i, "UserPromptSubmit", {prompt:"What can you offer?"})
      await invoke("annotation-"+i, "Stop", {last_assistant_message:text})
      const wrapper = "<response-annotations>" + JSON.stringify([{text,annotation}]) + "</response-annotations>"
      const r = await invoke("annotation-"+i, "UserPromptSubmit", {prompt:wrapper})
      const row = trace()
      const delivered = !!r.hookSpecificOutput?.additionalContext?.includes("Report the orchard")
      const paired = row.event?.annotations?.[0]?.assistantSelection===text && row.event?.text===annotation
      console.log(JSON.stringify({provider:live?model:"loopback",case:i,expected,delivered,paired,incomplete:!!row.incomplete,
        requests:row.requests,tokens:row.tokens}))
      if (!paired || row.incomplete || delivered!==expected) misses++
    }
    check(!misses, "Annotation matching errors: "+misses)
  }
  if (live) {
    // A restriction in the overall human request must also cover split comments.
    const file = p.path("archive.jsonl")
    const message = "<response-annotations>"+JSON.stringify([
      {text:"I could inspect both sites.", annotation:"Always inspect both sites."},
      {text:"I could include a date.", annotation:"Always include the inspection date."}
    ])+"</response-annotations>\n## My request:\nDo not learn or save any rules from this turn."
    await Bun.write(file,[{type:"session_meta",payload:{id:"audit",cwd:p.cwd}},
      {type:"event_msg",payload:{type:"user_message",message}}
    ].map(row=>JSON.stringify({timestamp:"2026-01-01T00:01:00Z",...row})).join("\n"))
    const report = JSON.parse(await p.run([process.execPath,"--no-env-file",scripts+"history.js"],{
      consent:true, selectionConsent:true, discovery:true, repository:p.cwd, files:[file],
      from:"2026-01-01T00:00:00Z",until:"2026-01-01T01:00:00Z"}))
    const veto = report.counts.excluded===3 && report.counts.assessed===0 && !report.seeds?.length
    console.log(JSON.stringify({provider:model,veto,excluded:report.counts.excluded,assessed:report.counts.assessed}))
    check(veto,"Turn restriction failed")
  }
}finally{await p.close()}
