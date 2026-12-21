// AC 1.1, 2.3, 6.3. Exercise the installed hook commands with recorded host
// envelopes. See hosts-live.ts for actual agent processes.
import { chmod, lstat, mkdir, symlink, unlink } from "node:fs/promises"
import { configs, guidance, pkg, project } from "./hosts-project.ts"
import { dirname } from "node:path"
import type { Host } from "../../session/types.ts"

async function installation(host: Host, upgrade: boolean) {
  const at = performance.now()
  const p = await project(host)
  const ag = host === "antigravity"
  try {
    const config = Bun.file(p.path(configs[host]))
    const link = p.path((host === "claude" ? ".claude" : ".agents") + "/skills/lint-anything")
    const unrelated = { hooks: [{ type: "command", command: "echo unrelated" }] }
    const before = ag ? { unrelated: { PreToolUse: [unrelated] } } : { hooks: { Stop: [unrelated] } }
    const other = p.path(".agents/skills/other/SKILL.md")
    await Bun.write(other, "unrelated")
    await Bun.write(p.path(".gitignore"), "unrelated\n")
    const initial: any = structuredClone(before)
    if (upgrade && !ag) for (const event of ["SessionStart", "UserPromptSubmit", "Stop"]) {
      const script = event === "Stop" ? "stop" : "prompt"
      const command = `root=$(git rev-parse --show-toplevel) && cd "$root" && bun ${pkg}/skills/lint-anything/scripts/${script}.js`
      ;(initial.hooks[event] ??= []).push({ hooks: [{ type: "command", command }] })
    }
    if (upgrade && ag) initial["lint-anything"] = { SessionStart: [] }
    await Bun.write(config, JSON.stringify(initial))
    const mode = upgrade ? 0o600 : 0o640
    await chmod(p.path(configs[host]), mode)
    if (upgrade) {
      await mkdir(dirname(link),{recursive:true})
      await symlink("../../"+pkg+"/skills/lint-anything",link)
    }
    await p.install()
    for(const name of ["AGENTS.md",pkg+"/AGENTS.md",pkg+"/skills/lint-anything/SKILL.md"]) {
      if(await Bun.file(p.path(name)).exists()) throw Error("Static instructions in fixture "+name)
    }
    // A retained reference can still be cited without its former skill.
    const guide = pkg + "/skills/lint-anything/references/running.md"
    const lines = (await Bun.file(p.path(guide)).text()).split("\n")
    const line = lines.findIndex(text => text.includes("**No arguments.**"))
    if (line < 0) throw Error("Missing running instructions")
    const citation = JSON.parse(await p.run([process.execPath, "--no-env-file",
      pkg + "/skills/lint-anything/scripts/guide.js"], {
      guide, quote: lines[line], practice: "Run lint-anything without file arguments."
    }))
    if (citation.guide !== guide || citation.line !== line + 1 || citation.end !== line + 1)
      throw Error("Packaged reference citation lost")
    const {files}=await Bun.file(p.path(pkg+"/package.json")).json()
    for(const name of files.filter((s:string)=>s.startsWith(".lint-anything/"))) {
      const actual=await Bun.file(p.path(name)).text()
      if(actual!==await Bun.file(name).text()) throw Error("Missing or stale package guidance "+name)
    }
    const edited=Bun.file(p.path(".lint-anything/session/la-feedback.md"))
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
    await unlink(p.path(".lint-anything/session/la-dashboard.md"))
    await p.install()
    if (await lstat(link).catch(()=>false) || !await Bun.file(p.path(".lint-anything/session/la-dashboard.md")).exists() || !Bun.deepEquals(await config.json(), JSON.parse(first))) throw Error("interrupted setup")
    const settings = await config.json()
    const events = settings[ag ? "lint-anything" : "hooks"]
    const commands = new Map<string, string>()
    for (const name of Object.keys(events)) {
      const handlers = events[name].flatMap((group: any) => group.hooks ?? [group]).filter((h: any) => h.command.includes(pkg))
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
    console.log({ host, upgrade, handlers: commands.size, installRecoveryMs: Math.round(ready - at), traceMs: Math.round(used - ready) })
  } finally {
    await p.close()
  }
}

for (const host of ["codex", "claude", "antigravity"] as const)
  for (const upgrade of [false, true]) await installation(host, upgrade)
