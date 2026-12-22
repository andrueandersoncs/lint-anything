// Send the actual setup prompt to the hooks in the current packed product.
// The loopback provider records normalized events and never runs the helpers.
import { configs, pkg, project } from "../../hosts-project.ts"
import { operation } from "../../../../session/hosts.ts"

const html=await Bun.file("site/index.html").text()
const prompt=html.match(/aria-label="Setup prompt text">([^<]+)<\/textarea>/)?.[1]
if(!prompt)throw Error("Missing setup prompt")
for(const host of ["codex","claude","antigravity"] as const) {
  const p=await project(host)
  try{
    await p.install()
    await p.install()
    const settings=await Bun.file(p.path(configs[host])).json()
    const ag=host==="antigravity"
    const name=ag?"PreInvocation":"UserPromptSubmit"
    const handler=settings[ag?"lint-anything":"hooks"][name][0]
    const input=ag?{hookEventName:name,conversationId:"entry",lastUserInput:prompt,invocationNum:0,initialNumSteps:1}
      :{hook_event_name:name,session_id:"entry",turn_id:"turn",prompt}
    await p.run(["sh","-c",(handler.hooks??[handler])[0].command],input)
    if(!p.prefixes.some(events=>events[0]?.text===prompt))throw Error(host+" dropped setup evidence")
    const names=new Set<string>()
    // Inspect the actual shipped instructions, without supplying any reference files.
    const files:string[]=(await Bun.file(p.path(pkg+"/package.json")).json()).files
    for(const file of files.filter(path=>path.startsWith(".lint-anything/session/"))){
      const source=await Bun.file(p.path(file)).text()
      if(source!==await Bun.file(p.path(pkg+"/"+file)).text())throw Error("Changed installed rule "+file)
      for(const [,command,helper] of source.matchAll(/(bun node_modules\/[^\s]+\/scripts\/([\w-]+)\.js)/g)){
        // The guide review helper emits no dedicated operation label.
        const label=helper==="guide"?"shell command":"lint-anything "+helper
        if(!await Bun.file(p.path(command!.slice(4))).exists()||
            operation("Bash",{command})!==label)throw Error("Unrecognized helper "+helper)
        names.add(helper!)
      }
    }
    if(["candidates","review","review-session","history","score","guide","replay","confirm"].some(id=>!names.has(id)))throw Error("Missing helper in starter graph")
    console.log(host,prompt.length,"characters received and",names.size,"installed helper paths recognized")
  }finally{await p.close()}
}
