// AC 1.1, 2.3, 6.3. Exercise the installed hook commands with recorded host
// envelopes. See hosts-live.ts for actual agent processes.
import { chmod, lstat, mkdir, symlink, unlink } from "node:fs/promises"
import assert from "node:assert/strict"
import { configs, guidance, pkg, project } from "./hosts-project.ts"
import { node } from "./contextual-fixture.ts"
import { dirname } from "node:path"
import { header } from "../../session/assessment.ts"
import { serialize } from "../../session/rules.ts"
import type { Host } from "../../session/types.ts"
import { previousRun, run } from "../../timeline/hook-settings.ts"

async function installation(host: Host, revision?: string) {
  const upgrade = !!revision
  const at = performance.now()
  const p = await project(host)
  const ag = host === "antigravity"
  try {
    const config = Bun.file(p.path(configs[host]))
    const link = p.path((host === "claude" ? ".claude" : ".agents") + "/skills/lint-anything")
    const oldCommand = (script: string) => run(host,script).replace("/dist/scripts/", "/skills/lint-anything/scripts/")
    const unrelated = { hooks: [{ type: "command", command: upgrade ? oldCommand("stop")+" --custom" : "echo unrelated" }] }
    const before = ag ? { unrelated: { PreToolUse: [unrelated] } } : { hooks: { Stop: [unrelated] } }
    if (!upgrade) {
      // New installations have no reason to traverse shared skill folders.
      await mkdir(p.home+"/shared")
      await mkdir(dirname(dirname(link)), { recursive:true })
      await symlink(p.home+"/shared",dirname(link))
    }
    const other = dirname(link)+"/other/SKILL.md"
    await Bun.write(other, "unrelated")
    await Bun.write(p.path(".gitignore"), "unrelated\n")
    const initial: any = structuredClone(before)
    if (upgrade && !ag) for (const event of ["SessionStart", "UserPromptSubmit", "Stop"]) {
      const script = event === "Stop" ? "stop" : "prompt"
      const command = `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${pkg}/skills/lint-anything/scripts/${script}.js`
      ;(initial.hooks[event] ??= []).push({ hooks: [{ type: "command", command }] })
    }
    if (upgrade) {
      // A project can have both the original command and a later
      // registration with a fallback to the primary checkout.
      const legacy = [oldCommand("tool"),previousRun(host,"tool"),previousRun(host,"tool").replace("/dist/scripts/", "/skills/lint-anything/scripts/")]
        .map(command=>({type:"command",command}))
      if (ag) initial["lint-anything"] = { SessionStart: [{type:"command",command:oldCommand("prompt")}], PreToolUse: [{matcher:".*",hooks:legacy}] }
      else initial.hooks.PreToolUse = [{hooks:legacy}]
    }
    await Bun.write(config, JSON.stringify(initial))
    const mode = upgrade ? 0o600 : 0o640
    await chmod(p.path(configs[host]), mode)
    const {files}: {files:string[]} = await Bun.file(p.path(pkg+"/package.json")).json()
    const rules = files.filter(name=>name.startsWith(".lint-anything/session/"))
    const prior = new Map<string,string>()
    const custom = ".lint-anything/session/la-feedback.md"
    const editedRules = new Set<string>()
    const legacyWindows = revision === "613e3e2"
    if (revision) {
      const released = (await Bun.$`git ls-tree -r --name-only ${revision} .lint-anything/session`.quiet()).text().split("\n")
      const previousRules = rules.filter(name => released.includes(name))
      await Bun.$`git archive ${revision} -- ${previousRules} | tar -xf - -C ${p.cwd}`.quiet()
      if (ag) {
        editedRules.add(custom)
        await Bun.write(p.path(custom),await Bun.file(p.path(custom)).text()+"\nCustom guidance.\n")
        for (const id of ["history-evidence","finding-rule","history-order","la-recovery"]) {
          const name = `.lint-anything/session/${id}.md`
          if (!previousRules.includes(name)) continue
          editedRules.add(name)
          const original = await Bun.file(p.path(name)).text()
          const edited = original.replace(/^match: .+$/m,"match: Apply only to this repository.")
          await Bun.write(p.path(name),edited === original ? original+"\nCustom guidance.\n" : edited)
        }
      }
      for(const name of previousRules) prior.set(name,await Bun.file(p.path(name)).text())
      await mkdir(dirname(link),{recursive:true})
      await symlink("../../"+pkg+"/skills/lint-anything",link)
    }
    await p.install()
    for(const name of ["AGENTS.md",pkg+"/AGENTS.md",pkg+"/skills"]) {
      if(await lstat(p.path(name)).catch(()=>false)) throw Error("Static instructions in fixture "+name)
    }
    // Users can still supply a standalone instruction as evidence.
    const guide = "docs/references/running.md"
    const quote = "Run lint-anything without file arguments."
    await Bun.write(p.path(guide),"# Running\n\n"+quote+"\n")
    const citation = JSON.parse(await p.run([process.execPath,"--no-env-file",pkg+"/dist/scripts/guide.js"],
      {guide,quote,practice:quote}))
    if (citation.guide !== guide || citation.line !== 3 || citation.end !== 3)
      throw Error("Project reference citation lost")
    for(const name of files.filter(s=>s.startsWith(".lint-anything/"))) {
      const packaged = await Bun.file(name).text()
      if (packaged !== await Bun.file(p.path(pkg+"/"+name)).text()) throw Error("Stale package guidance "+name)
      const old = prior.get(name)
      const expected = old && editedRules.has(name) ? old : old && legacyWindows ?
        old.slice(0,old.indexOf("\n---\n")+5)+packaged.slice(packaged.indexOf("\n---\n")+5) : packaged
      if (await Bun.file(p.path(name)).text() !== expected) throw Error("Incorrect guidance after setup "+name+" from "+(revision ?? "fresh install"))
    }
    const edited=Bun.file(p.path(custom))
    const local=(await edited.text())+"\nLocal revision.\n"
    await Bun.write(edited,local)
    const first = await config.text()
    for (let i = 0; i < 2; i++) {
      await p.install()
      if (await config.text() !== first) throw Error("changed on repeated setup")
    }
    if(await edited.text()!==local) throw Error("Local rule overwritten")
    const installed = await config.json()
    const hooks = installed[ag ? "lint-anything" : "hooks"]
    delete hooks.PreToolUse
    await Bun.write(config, JSON.stringify(installed))
    const missing = p.path(".lint-anything/session/la-dashboard.md")
    await unlink(missing)
    await p.install()
    if (await lstat(link).catch(()=>false) || !await Bun.file(missing).exists() || !Bun.deepEquals(await config.json(), JSON.parse(first))) throw Error("interrupted setup")
    const settings = await config.json()
    const events = settings[ag ? "lint-anything" : "hooks"]
    const commands = new Map<string, string>()
    for (const name of Object.keys(events)) {
      const group = events[name].flatMap((entry: any) => entry.hooks ?? [entry])
      if (group.some((h: any) => h.command.includes(pkg+"/skills/") && !h.command.endsWith(" --custom")))
        throw Error("Stale package registration on "+name)
      const handlers = group.filter((h: any) => h.command.includes(pkg+"/dist/scripts/"))
      if (handlers.length !== 1) throw Error("unexpected handler count on " + name)
      commands.set(name, handlers[0].command)
    }
    const ready = performance.now()
    const invoke = async (name: string, fields = {}) => {
      const input = ag
        ? { hookEventName: name, conversationId: "fixture", lastUserInput: "Open a PR", ...fields }
        : { hook_event_name: name, session_id: "fixture", turn_id: "turn", ...fields }
      const text = await p.run(["sh", "-c", commands.get(name)!], input)
      return JSON.parse(text || "{}")
    }
    await invoke("SessionStart")
    const reply = await invoke(ag ? "PreInvocation" : "UserPromptSubmit", { prompt: "Open a PR", invocationNum: 0, initialNumSteps: 1 })
    const received = ag ? reply.injectSteps?.[0]?.systemMessage?.systemMessage : reply.hookSpecificOutput?.additionalContext
    if (!received?.includes(guidance)) throw Error(host + " missed prompt guidance")
    if (ag) await invoke("PreInvocation", { invocationNum: 1, initialNumSteps: 2 })
    const operation = (id: string, command: string) => ag
      ? { toolCall: { name: "run_command", id, args: { CommandLine: command } } }
      : { tool_name: "Bash", tool_use_id: id, tool_input: { command } }
    const draft = operation("draft", 'gh pr create --draft --title "PRIVATE_MARKER"')
    const denied = await invoke("PreToolUse", draft)
    if ((ag ? denied.decision : denied.hookSpecificOutput?.permissionDecision) !== "deny") throw Error("draft passed")
    const revised = operation("ready", "gh pr create")
    if (Object.keys(await invoke("PreToolUse", revised)).length) throw Error("unexpected authorization or change")
    await invoke("PostToolUse", { ...revised, tool_response: { exit_code: 0, stdout: "PRIVATE_MARKER" }, result: "Command exited with code 0.\nPRIVATE_MARKER" })
    const failed = operation("failed", "bun test")
    await invoke("PreToolUse", failed)
    await invoke(host === "claude" ? "PostToolUseFailure" : "PostToolUse",
      { ...failed, tool_response: { exit_code: 1 }, result: "Command exited with code 1." })
    const transcriptPath=p.path("brain/fixture/.system_generated/logs/transcript_full.jsonl")
    if (ag) await Bun.write(transcriptPath,[
      {type:"USER_INPUT",source:"USER_EXPLICIT",status:"DONE",step_index:1,content:"<USER_REQUEST>\nOpen a PR\n</USER_REQUEST>"},
      {type:"PLANNER_RESPONSE",source:"MODEL",status:"DONE",step_index:2,content:"Reported the failure."}
    ].map(row=>JSON.stringify(row)).join("\n"))
    await invoke("Stop", { ...ag && {cwd:p.cwd,transcriptPath}, terminationReason: "NO_TOOL_CALL", fullyIdle: true, last_assistant_message: "Reported the failure." })
    const trace = p.prefixes.at(-1)!
    if (trace.map(e => e.kind).join(",") !== "prompt,request,request,result,request,result,stop" ||
        !trace[1]?.denied || !trace[3]?.success || trace[5]?.success !== false ||
        trace[2]?.call !== trace[3]?.call || trace[4]?.call !== trace[5]?.call) throw Error(JSON.stringify(trace))
    const used = performance.now()
    await p.install("remove")
    await p.install("remove")
    if (((await lstat(p.path(configs[host]))).mode & 0o777) !== mode ||
        JSON.stringify(await config.json()) !== JSON.stringify(before) || await lstat(link).catch(() => false) ||
        (await Bun.file(other).text()) !== "unrelated" || (await Bun.file(p.path(".gitignore")).text()) !== "unrelated\n/.lint-anything/cache/\n")
      throw Error("unrelated settings changed")
    console.log({ host, revision: revision ?? "fresh", handlers: commands.size, installRecoveryMs: Math.round(ready - at), traceMs: Math.round(used - ready) })
  } finally {
    await p.close()
  }
}

// The lowest-scoring instruction is first alphabetically and only one
// character long. The other eight must arrive whole, in filename order.
async function guidanceLimit(host: Host) {
  const ag = host === "antigravity"
  const p = await project(host, undefined, async (_,questions) => questions.map(({instructions:q}) =>
    q.startsWith("Match [extra]") ? .81 : Number(q.startsWith("Match [section-") || q.startsWith("Compatible"))))
  try {
    await p.setup()
    const bodies = Array.from({length:8}, (_,i) => String(i).repeat(2000))
    for (const [i,body] of ["x", ...bodies].entries()) {
      const id = i ? "section-"+i : "extra"
      const rule = node(id,"Include this section.","prompt",[],body)
      await Bun.write(p.path(".lint-anything/session/"+id+".md"), serialize(rule))
    }
    const hooks = (await Bun.file(p.path(configs[host])).json())[ag ? "lint-anything" : "hooks"]
    const name = ag ? "PreInvocation" : "UserPromptSubmit"
    const entry = hooks[name][0]
    const prompt = "Prepare a report."
    const reply = JSON.parse(await p.run(["sh","-c",(entry.hooks?.[0] ?? entry).command], ag ?
      {hookEventName:name,conversationId:"limit",lastUserInput:prompt,invocationNum:0,initialNumSteps:1} :
      {hook_event_name:name,session_id:"limit",turn_id:"1",prompt}))
    const received = ag ? reply.injectSteps?.[0]?.systemMessage?.systemMessage : reply.hookSpecificOutput?.additionalContext
    assert.equal(received, header + bodies.join("\n"), host)
  } finally { await p.close() }
}

// Exercise released files, intermediate graph formats and both pre-merge versions.
for (const [host, prior] of [["codex","1abc311"],["claude","613e3e2"],["antigravity","c340dbb"]] as const) {
  await guidanceLimit(host)
  await installation(host)
  for (const revision of [prior, "acf00a5", "00e6547", "e1b0a3e"]) await installation(host, revision)
}
