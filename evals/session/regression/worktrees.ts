// Exercise what Git actually gives a new worktree, including local changes.
// No checkout-local package, host settings, model credentials or traces copied.
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { mkdtemp, rename, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { configs, developmentRun, registrations } from "../../../timeline/hook-settings.ts"
import { installedHooks } from "../../../timeline/trace-health.ts"
import { loadRules } from "../../../session/rules.ts"
import { scenarioQuestion } from "../../../session/scenario.ts"
import { registerWorktrees } from "../../../dev/worktrees.ts"

const home = await mkdtemp(join(tmpdir(), "lint-development-"))
const clone = join(home,"repo")
const cwd = join(home,"new worktree")
const original = process.cwd()
let authorization: string|null = "Bearer synthetic"
const matches = new Map<string,string>()
const compliance = new Set<string>()
const server = Bun.serve({
  hostname:"127.0.0.1", port:0,
  async fetch(req) {
    assert.equal(req.headers.get("authorization"),authorization)
    const {state,questions} = await req.json() as { state: string; questions: Record<string,{instructions:string}> }
    for (const {instructions} of Object.values(questions)) {
      // Node IDs stay local even when the fixture selects questions by ID.
      assert(!instructions.startsWith("Match ["))
      if (instructions===matches.get("dev-verify-fix"))
        assert.doesNotMatch(instructions,/parent path|Guidance under consideration/)
    }
    const positive = state.includes("extract conventions")
      ? ["la-learn","la-guides"] : ["work-description","dev-change","dev-verify-fix"]
    return Response.json({answers:Object.fromEntries(Object.entries(questions).map(([id,q])=>[
      id,{noul:positive.some(key=>q.instructions===matches.get(key)) || compliance.has(q.instructions) ||
        q.instructions.includes("can be followed alongside") ? .99 : .01}
    ]))})
  }
})
const env: Record<string,string> = { HOME:home, USER:"fixture", PATH:dirname(process.execPath)+":/usr/bin:/bin" }
async function run(cmd:string[], input?:unknown, dir=input ? join(cwd,"session") : cwd) {
  const child = Bun.spawn(cmd, {cwd:dir, env, timeout:20000,
    stdin:new Blob([JSON.stringify(input) ?? ""]),stdout:"pipe",stderr:"pipe"})
  const [status,out,err] = await Promise.all([child.exited,child.stdout.text(),child.stderr.text()])
  assert.equal(status,0,err)
  return out.trim()
}
try {
  // Create the candidate commit entirely inside a disposable repository.
  await Bun.$`git init --quiet ${clone}`
  const sources = [".gitignore","package.json","bun.lock","tsconfig.json","tsconfig.lib.json",
    ".lint-anything/session",".lint-anything/learning","dev/hook.ts","dev/model.ts","dev/helper.ts",...Object.values(configs),
    "session","src","learning","timeline","site/assets","index.ts","score.ts","select-steps.ts","replay.ts"]
  const candidate = (await Bun.$`git ls-files --cached --others --exclude-standard -z -- ${sources}`.quiet()).text()
    .split("\0").filter(path=>path && existsSync(path))
  const files = Buffer.from([...new Set([...candidate,...Object.values(configs)])].join("\0")+"\0")
  await Bun.$`tar -cf - --no-recursion --null -T - < ${files} | tar -xf - -C ${clone}`
  await Bun.$`git -C ${clone} add --force --all`
  await Bun.$`git -C ${clone} -c core.hooksPath=/dev/null -c user.name=Fixture -c user.email=fixture@example.invalid commit --quiet --no-gpg-sign -m fixture`
  await Bun.$`git -C ${clone} worktree add --quiet --detach ${cwd} HEAD`
  const model = join(home,"private model.env")
  await Bun.write(model,`LINT_ANYTHING_MODEL=fixture
LINT_ANYTHING_ENDPOINT=${server.url.origin}/decision
PROVIDER_KEY=synthetic
LINT_ANYTHING_API_KEY=$PROVIDER_KEY
`)
  await Bun.$`git -C ${clone} config --local lint-anything.developmentEnv ${model}`
  process.chdir(cwd)
  // Install the normal development dependencies. No build or consumer setup.
  await Bun.$`bun --no-env-file install --offline --frozen-lockfile --ignore-scripts`.quiet()
  assert(!await Bun.file("node_modules/@andrueandersoncs/lint-anything/package.json").exists())
  const rules = await loadRules()
  for (const rule of rules) {
    if (rule.match && rule.match!=="_") matches.set(rule.id,scenarioQuestion(rule.match).instructions)
    if (rule.criteria) compliance.add(scenarioQuestion(rule.criteria.false).instructions)
  }
  // Reaching the shared child already settles its applicability.
  assert(!matches.has("dev-integration"))
  const guidance = rules.find(r=>r.id==="dev-verify")!.body
  const integration = rules.find(r=>r.id==="dev-integration")!.body
  assert(guidance.length>0)
  assert(integration.length>0)
  const tracked = await run(["git","ls-files",".lint-anything/session/*.md"])
  assert.equal(rules.length,tracked.split("\n").length)
  await run([process.execPath,"--no-env-file","-e",`
    import {recording,changeTrace} from "./timeline/trace-store.ts"
    if(recording()) throw Error("Unexpected inherited recording")
    changeTrace({action:"capture", enabled:true, days:1})
  `])
  for (const {host,hooks} of installedHooks()) {
    assert(hooks.every(h=>h.available && h.development))
    if (host==="claude") {
      // A host configuration replaces the shared settings as a unit.
      await Bun.write(model,"LINT_ANYTHING_ENDPOINT=http://127.0.0.1:1/disabled\nLINT_ANYTHING_MODEL=disabled\nLINT_ANYTHING_API_KEY=fixture\n")
      authorization=null
      env.LINT_ANYTHING_MODEL="override"
      env.LINT_ANYTHING_ENDPOINT=server.url.origin+"/decision"
    }
    const ag = host==="antigravity"
    const file = configs[host as keyof typeof configs]
    const events = (await Bun.file(file).json())[ag ? "lint-anything" : "hooks"]
    const commands = new Map<string,string>()
    for (const [name,script,timeout] of registrations(host)) {
      const handler = {type:"command",command:developmentRun(host,script),timeout}
      const group = events[name][0]
      assert.deepEqual(events[name],[ag && !name.endsWith("ToolUse") ? handler :
        {...ag && {matcher:".*"},hooks:[handler]}])
      commands.set(name,(group.hooks?.[0] ?? group).command)
    }
    const prompt = "Implement a fix for lint-anything's hook evaluator."
    const invoke = (name:string,fields={})=>run(["sh","-c",commands.get(name)!],ag
      ? {hookEventName:name,conversationId:host,lastUserInput:prompt,...fields}
      : {hook_event_name:name,session_id:host,turn_id:"one",...fields})
    await invoke("SessionStart")
    const reply = JSON.parse(await invoke(ag ? "PreInvocation" : "UserPromptSubmit",
      {prompt,invocationNum:0,initialNumSteps:1}) || "{}")
    const text = ag ? reply.injectSteps?.[0]?.systemMessage?.systemMessage : reply.hookSpecificOutput?.additionalContext
    assert(text?.includes(guidance),host+" missed project guidance")
    assert.equal(text.split(integration).length,2,host+" must receive the shared practice once")
    if(host==="codex") {
      const tool = {tool_name:"Bash", tool_use_id:"check", tool_input:{command:"bun index.ts"}}
      await invoke("PreToolUse",tool)
      await invoke("PostToolUse",{...tool,tool_response:{exit_code:0}})
      await invoke("Stop",{last_assistant_message:"Verified the fix."})
      const kinds = await run([process.execPath,"--no-env-file","-e",`
        import {readTraces} from "./timeline/trace-store.ts"
        import {hash} from "./session/rules.ts"
        console.log(readTraces(hash("codex:codex")).map(e=>e.kind).join(","))
      `])
      assert.equal(kinds,"start,prompt,request,result,stop")
      const file = "references/fixture.md"
      const quote = "Publish pull requests ready for review."
      await Bun.write(file,quote+"\n")
      const guide = await invoke("UserPromptSubmit",{session_id:"learn",prompt:"Please extract conventions from "+file})
      const instruction = JSON.parse(guide).hookSpecificOutput.additionalContext
      assert(instruction.includes("bun dev/helper.ts guide.js"))
      assert(!instruction.includes("node_modules/"))
      const citation = JSON.parse(await run(["bun","dev/helper.ts","guide.js"],
        {guide:file,quote,practice:quote},cwd))
      assert.equal(citation.guide,file)
      await rm(file)
    }
    console.log(host,hooks.length,"source hooks, project guidance delivered")
  }
  assert.equal(await run(["git","status","--porcelain"]),"")
  console.log(rules.length,"tracked rules, Codex prompt through Stop traced, worktree clean")
  // A just-created worktree has no node_modules. Distinguish the two graphs.
  await rename("node_modules",join(clone,"node_modules"))
  const local = await Bun.file(configs.codex).json()
  const command = local.hooks.UserPromptSubmit[0].hooks[0].command
  const verify = ".lint-anything/session/dev-verify.md"
  await Bun.write(verify,(await Bun.file(verify).text()).replace(guidance,"Verify this linked checkout."))
  const first = await run(["sh","-c",command],{hook_event_name:"UserPromptSubmit",
    session_id:"fresh",turn_id:"first",prompt:"Fix the hook evaluator."})
  assert(JSON.parse(first).hookSpecificOutput.additionalContext.includes("Verify this linked checkout."))
  const file = "references/worktree.md"
  const quote = "Review the output from this checkout."
  await Bun.write(file,quote+"\n")
  const citation = JSON.parse(await run(["bun","dev/helper.ts","guide.js"],{guide:file,quote,practice:quote},cwd))
  assert.equal(citation.guide,file)
  await rm(file)
  assert(!existsSync("node_modules"))
  console.log("No local dependencies, primary engine, worktree-local rule")
  // An older worktree can carry the registration alone.
  await rename("dev/hook.ts",join(home,"entry"))
  await rename(".lint-anything/session",join(home,"rules"))
  const reply = await run(["sh","-c",command],{hook_event_name:"UserPromptSubmit",
    session_id:"older",turn_id:"two",prompt:"Fix the hook evaluator."})
  assert(JSON.parse(reply).hookSpecificOutput.additionalContext.includes(guidance))
  const events = await run([process.execPath,"--no-env-file","-e",`
    import {readTraces} from "./timeline/trace-store.ts"
    import {hash} from "./session/rules.ts"
    console.log(readTraces(hash("codex:older")).length)
  `])
  assert.equal(events,"1")
  assert.equal((await Bun.$`git -C ${clone} status --porcelain`.quiet()).text(),"")
  console.log("Local registration, primary graph, worktree-local trace")
  await run(["git","rm","--quiet",...Object.values(configs)])
  assert.deepEqual(await registerWorktrees(),{worktrees:2,added:[]})
  await run(["git","-c","core.hooksPath=/dev/null","-c","user.name=Fixture","-c","user.email=fixture@example.invalid",
    "commit","--quiet","--no-gpg-sign","-m","old branch"])
  const custom = '{"hooks":{}}'
  await Bun.write(configs.claude,custom)
  const repair = await registerWorktrees()
  assert.equal(repair.added.length,2)
  for (const name of [configs.codex,configs.antigravity])
    assert.deepEqual(await Bun.file(name).json(),await Bun.file(join(clone,name)).json())
  assert.equal(await Bun.file(configs.claude).text(),custom)
  assert.deepEqual(await registerWorktrees(),{worktrees:2,added:[]})
  console.log("Repaired missing settings once, preserved staged deletions and custom settings")
} finally {
  process.chdir(original)
  server.stop(true)
  await rm(home,{recursive:true,force:true})
}
