// Diagnostic build for the disposable orchard fixture. Keep the same hook
// commands. Observe categories on entry only. Never persist prompt values,
// identifiers, command text, paths or the contents of any host metadata.
import {realpath, lstat, rename} from "node:fs/promises"
import {join} from "node:path"
const root = await realpath(Bun.argv[2]!)
if (!root.endsWith("/orchard-codex-trial") || !(await Bun.file(join(root,"README.md")).text()).startsWith("Disposable offline hook fixture.") ||
  !(await Bun.file(join(root,".env.local")).text()).includes("http://127.0.0.1:")) throw Error("Expected the disposable project")
const relative = "node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/prompt.js"
const target = join(root,relative)
const saved = target+".original"
if (await realpath(target)!==target || !(await lstat(target)).isFile()) throw Error("Unexpected path")
if (Bun.argv[3]==="restore") {
  await rename(saved,target)
} else {
  if (await Bun.file(saved).exists()) throw Error("Restore prior build first")
  const build = await Bun.build({
    entrypoints:["learning/prompt.ts"], target:"bun", minify:true,
    plugins:[{name:"fixture-events",setup(build){
      build.onLoad({filter:/\/session\/runtime\.ts$/},async ({path})=>{
        const source = await Bun.file(path).text()
        const marker = "const hook = normalize(await Bun.stdin.json(), host as Host)"
        if(!source.includes(marker))throw Error("Unexpected runtime")
        return {loader:"ts",contents:source.replace(marker,`
          const raw = await Bun.stdin.json()
          const hook = normalize(raw, host as Host)
          if(process.cwd()===${JSON.stringify(root)} && ["UserPromptSubmit","SessionStart"].includes(raw.hook_event_name)) {
            const shape = {user:raw.hook_event_name==="UserPromptSubmit",match:raw.prompt?.includes?.("orchard trial"),
              normalized:!!hook, hasSession:!!raw.session_id, hasTurn:!!raw.turn_id, hasAgent:!!raw.agent_id,
              remote:!!raw.tool_target_is_remote, inRoot:raw.cwd===process.cwd(), promptType:typeof raw.prompt,
              safe:!!hook?.event && !!clean(hook.event).text}
            await Bun.write(".lint-anything/cache/shape-"+crypto.randomUUID()+".json",JSON.stringify(shape))
          }
        `)}
      })
    }}]
  })
  if(!build.success || build.outputs.length!==1) throw Error("Unexpected build result")
  await rename(target,saved)
  try { await Bun.write(target,build.outputs[0]!) }
  catch (error) { await rename(saved,target); throw error }
}
