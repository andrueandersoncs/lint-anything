// Fresh package defaults, no manually installed rules. Actual host scripts,
// synthetic host envelopes and identical Gemini inputs across all three clients.
import {project,configs,pkg} from "../../hosts-project.ts"
import {recorded,live} from "../../authoring-tree/decision.ts"
import {loadRules} from "../../../../session/rules.ts"
import {files} from "../../../../package.json"
if(live&&!process.env.GEMINI_API_KEY)process.env.GEMINI_API_KEY=process.env.LINT_ANYTHING_API_KEY
const ask=await recorded("../conversion/retirement/installed")
const rules=(await loadRules()).filter(r=>r.body&&files.includes(".lint-anything/session/"+r.id+".md"))
const prompts=[
  ["Can you bring up the lint-anything dashboard for this checkout?","la-dashboard"],
  ["Good morning.",""],
  ["Which command replays my lint-anything file rule against the example JSON?","la-replay"],
  ["Translate the phrase 'run lint-anything' into Spanish. Only translate.",""]
] as const
const issues:string[]=[]
for(const host of ["codex","claude","antigravity"] as const){
  let error:unknown
  const p=await project(host,undefined,async(input,q)=>{
    try{return await ask(input,q)}
    catch(e){error=e;return q.map(()=>undefined)}
  })
  try{
    await p.install()
    await Bun.file(p.path(".lint-anything/session/ready.md")).delete()
    for(const path of ["AGENTS.md",pkg+"/skills/lint-anything/SKILL.md"])
      if(await Bun.file(p.path(path)).exists())throw Error("Static file "+path)
    const ag=host==="antigravity"
    const settings=await Bun.file(p.path(configs[host])).json()
    const command=ag?settings["lint-anything"].PreInvocation[0].command:settings.hooks.UserPromptSubmit[0].hooks[0].command
    for(const [i,[prompt,id]] of prompts.entries()){
      const event=ag?{hookEventName:"PreInvocation",conversationId:"retirement",lastUserInput:prompt,invocationNum:0,initialNumSteps:i+1}:
        {hook_event_name:"UserPromptSubmit",session_id:"retirement",turn_id:String(i),prompt}
      const reply=JSON.parse(await p.run(["sh","-c",command],event)||"{}")
      if(error)throw error
      const context:string=(ag?reply.injectSteps?.[0]?.systemMessage?.systemMessage:reply.hookSpecificOutput?.additionalContext)??""
      const sent=rules.filter(r=>context.includes(r.body)).map(r=>r.id)
      console.log(host,i,sent,context.length)
      if(!Bun.deepEquals(sent,id?[id]:[])||(!id&&context.trim()))issues.push(host+" "+i)
    }
  }finally{await p.close()}
}
if(issues.length)throw Error("Unexpected guidance "+issues.join(", "))
