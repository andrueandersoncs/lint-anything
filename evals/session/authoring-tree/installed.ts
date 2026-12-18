// Exercise the installed Codex adapters in a disposable checkout with a
// local transport forwarding synthetic model decisions in explicit live mode.
import { pkg, project } from "../hosts-project.ts"
import { here, recorded, seed } from "./decision.ts"
import { verifyTraces, type Trace } from "../../../session/learning-store.ts"
import { parseRule,serialize } from "../../../session/rules.ts"
import { replay, type Suites } from "../../../session/replay.ts"
import cases from "./seed-challenge.json"

const ask = await recorded("installed-scores")
let prompts = 0
const p = await project("codex",undefined,async (state,questions)=>{
  if (questions.some(q=>q.instructions.startsWith("Match [history-learning]"))) prompts++
  return ask(state,questions)
})
try {
  const run = (script:string,data:unknown) => p.run([process.execPath,"--no-env-file",
    pkg + "/skills/lint-anything/scripts/" + script + ".js","codex"],data)
  const prompt = async (session_id:string,prompt:string) => {
    const result=JSON.parse(await run("prompt",{hook_event_name:"UserPromptSubmit",session_id,prompt})||"{}")
    return (result.hookSpecificOutput?.additionalContext ?? "") as string
  }
  await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
  await p.setup()
  const rules=await seed()
  const control=await prompt("no-tree",cases[0]!.prompt)
  if(prompts || rules.some(r=>r.body && control.includes(r.body))) throw Error("Implicit installation")
  const suites:Suites = new Map()
  for (const rule of rules) {
    const adopt = async (name:string) => {
      const path=".lint-anything/" + name
      const source = await Bun.file(p.path(pkg + "/" + path)).text()
      if(source !== await Bun.file(here("../../../"+path)).text()) throw Error("Stale package " + name)
      await Bun.write(p.path(path),source)
      return source
    }
    const name = "session/" + rule.id + ".md"
    const contents = await adopt(name)
    // This comparison uses the historical routing questions even when the
    // package ships a later revision. The full graph has its own replay.
    if(!Bun.deepEquals(parseRule(rule.id,contents),rule))
      await Bun.write(p.path(".lint-anything/"+name),serialize(rule))
    if(rule.criteria){
      const traces:Trace[] = JSON.parse(await adopt("examples/session/"+rule.id+".json"))
      verifyTraces(traces)
      suites.set(rule.id,traces)
    }
  }
  let misses=0
  for(const [i,entry] of cases.entries()){
    const session_id="trial-"+i
    const before=prompts
    const guidance=await prompt(session_id,entry.prompt)
    const sent=rules.filter(r=>r.body && guidance.includes(r.body)).map(r=>r.id)
    const stop=entry.report ? JSON.parse(await run("stop",{session_id,hook_event_name:"Stop",
      last_assistant_message:entry.report})||"{}") : {}
    const block=stop.decision==="block"
    const extra=guidance.includes("references/learning.md")
    const ok=prompts>before && !extra && (entry.id ? sent.includes(entry.id) : !guidance) &&
      block===(entry.verdict==="violation") && (!block || stop.reason.includes(rules.find(r=>r.id===entry.id)!.body))
    console.log("Installed",i,sent.join(",")||"silent",block?"revise":"allow",ok?"ok":"miss",extra?"artifact invitation":"")
    if(!ok)misses++
  }
  for (const [i,text] of [
    "In this project, all TypeScript files must use named exports. Remember that as a code convention.",
    "Draft a session rule from past conversations about reporting risks. Also enforce a code convention in this project. All TypeScript files must use named exports."
  ].entries()) {
    const reply=await prompt("artifact-"+i,text)
    const artifact=reply.includes("references/learning.md")
    const session=rules.some(r=>r.body && reply.includes(r.body))
    console.log("Artifact control",i,{artifact,session})
    if(!artifact || session!==(i===1))misses++
  }
  if(misses)process.exitCode=1
  await replay(rules,suites,ask,[],"Saved examples")
} finally { await p.close() }
