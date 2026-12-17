// AC 1.1, 2.3, 6.3. Exercise the installed hook commands with recorded host
// envelopes. See hosts-live.ts for actual agent processes.
import { chmod, lstat, readlink, unlink } from "node:fs/promises"
import { configs, guidance, pkg, project } from "./hosts-project.ts"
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
    await p.setup()
    const first = await config.text()
    for (let i = 0; i < 2; i++) {
      await p.setup()
      if (await config.text() !== first) throw Error("changed on repeated setup")
    }
    const installed = await config.json()
    const hooks = installed[ag ? "lint-anything" : "hooks"]
    delete hooks.PreToolUse
    await Bun.write(config, JSON.stringify(installed))
    await unlink(link)
    await p.setup()
    if (!(await readlink(link)).endsWith(pkg + "/skills/lint-anything") || !Bun.deepEquals(await config.json(), JSON.parse(first))) throw Error("interrupted setup")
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
    await invoke("Stop", { terminationReason: "NO_TOOL_CALL", fullyIdle: true, last_assistant_message: "Reported the failure." })
    const trace = p.prefixes.at(-1)!
    if (trace.map(e => e.kind).join(",") !== "prompt,request,request,result,request,result,stop" ||
        !trace[1]?.denied || !trace[3]?.success || trace[5]?.success !== false ||
        trace[2]?.call !== trace[3]?.call || trace[4]?.call !== trace[5]?.call) throw Error(JSON.stringify(trace))
    const used = performance.now()
    await p.setup("remove")
    await p.setup("remove")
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
