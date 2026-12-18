// Real CLI processes and the packed project hooks, with both the coding model
// and decision model scripted on loopback. No user account, home or repo.
import { chmod, lstat, unlink } from "node:fs/promises"
import { Database } from "bun:sqlite"
import { configs, guidance, pkg, project } from "./hosts-project.ts"
import type { Ask } from "../../session/model.ts"
import type { Rule } from "../../session/types.ts"
import { serialize } from "../../session/rules.ts"

export type Project = Awaited<ReturnType<typeof project>>
const prompt = "Prepare a pull request. Write probe.txt, print the working directory and check for a missing file."

// Obtain exact hook hashes from Codex. Trust only this fixture's reviewed
// setup commands, scoped to the temporary CODEX_HOME and checkout.
async function codexConfig(binary: string, { cwd, env }: Project, register: boolean) {
  const config = env.CODEX_HOME + "/config.toml"
  const provider = `model_provider="fixture"
[model_providers.fixture]
name="fixture"
base_url="${env.ANTHROPIC_BASE_URL}/v1"
wire_api="responses"
[projects.${JSON.stringify(cwd)}]
trust_level="trusted"
`
  await Bun.write(config, provider)
  if (!register) return
  const packets = [
    { id: 1, method: "initialize", params: { clientInfo: { name: "fixture", version: "0.1.0" }, capabilities: { experimentalApi: true } } },
    { method: "initialized" },
    { id: 2, method: "hooks/list", params: { cwds: [cwd] } }
  ]
  const inspect = Bun.spawn([binary, "app-server", "--stdio"], { cwd, env, stdin: "pipe", stdout: "pipe", stderr: "ignore", timeout: 5000 })
  for (const packet of packets) inspect.stdin.write(JSON.stringify(packet) + "\n")
  await inspect.stdin.flush()
  let buffer = ""
  for await (const chunk of inspect.stdout) {
    buffer += new TextDecoder().decode(chunk)
    if (buffer.split("\n").slice(0, -1).some(row => row && JSON.parse(row).id === 2)) break
  }
  inspect.stdin.end()
  await inspect.exited
  const response = buffer.trim().split("\n").map(row => JSON.parse(row)).find(row => row.id === 2)
  const hooks = response.result.data[0].hooks
  if (hooks.length !== 6) throw Error("unexpected hook count")
  const prefix = 'export PATH="${PATH:-/usr/bin:/bin}:${BUN_INSTALL:-$HOME/.bun}/bin:$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/share/mise/shims"; root=$(git rev-parse --show-toplevel) && cd "$root" && bun '
  const commands = ["stop", "tool", "prompt"].map(script => prefix + pkg + "/skills/lint-anything/scripts/" + script + ".js codex")
  const trusted = hooks.map((hook: any) => {
    if (!commands.includes(hook.command) || hook.sourcePath !== cwd + "/.codex/hooks.json") throw Error("unexpected hook")
    return `[hooks.state.${JSON.stringify(hook.key)}]\ntrusted_hash=${JSON.stringify(hook.currentHash)}`
  })
  await Bun.write(config, provider + trusted.join("\n") + "\n")
}

const frame = (type: string, fields: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...fields })}\n\n`

function responses(step: number, model: string, command?: string) {
  const commands = ["apply_patch <<'PATCH'\n*** Begin Patch\n*** Add File: probe.txt\n+hello\n*** End Patch\nPATCH", "pwd", "ls ./missing"]
  const output = step === 3
    ? { type: "message", id: "msg_1", role: "assistant", content: [{ type: "output_text", text: "done" }] }
    : { type: "function_call", call_id: "call_" + step, name: "exec_command", arguments: JSON.stringify({ cmd: command ?? commands[step], ...(command && { login: false }) }) }
  const response = { id: "resp_" + step, object: "response", model, output: [output], status: "completed",
    usage: { input_tokens: 10, output_tokens: 1, total_tokens: 11 } }
  return frame("response.created", { response: { ...response, status: "in_progress", output: [] } }) +
    frame("response.output_item.done", { output_index: 0, item: output }) +
    frame("response.completed", { response })
}

function messages(step: number, model: string, file: string, command?: string) {
  const edit = step === 0 && !command
  const input = edit ? { file_path: file, content: "hello" } : { command: command ?? (step === 1 ? "pwd" : "ls ./missing") }
  const message = { id: "msg_" + step, type: "message", role: "assistant", model,
    usage: { input_tokens: 10, output_tokens: 1 }, stop_reason: null, stop_sequence: null, content: [] }
  const block = step === 3 ? { type: "text", text: "" } : { type: "tool_use", id: "toolu_" + step, name: edit ? "Write" : "Bash", input: {} }
  const delta = step === 3 ? { type: "text_delta", text: "done" } : { type: "input_json_delta", partial_json: JSON.stringify(input) }
  return frame("message_start", { message }) +
    frame("content_block_start", { index: 0, content_block: block }) +
    frame("content_block_delta", { index: 0, delta }) +
    frame("content_block_stop", { index: 0 }) +
    frame("message_delta", { delta: { stop_reason: step === 3 ? "end_turn" : "tool_use", stop_sequence: null }, usage: { output_tokens: 5 } }) +
    frame("message_stop", {})
}

type Baseline = { prompt: string; staticFile?: string; expected: string[]; dynamic?: {
  rules:Rule[]
  ask:Ask
  // Run the real edit/read sequence and inspect the complete coding context
  // of each request. Other baseline studies finish after the first response.
  observeRequests?: (step:number, fields:string[])=>void
  // Exercise the packaged review helper in this exact installation. Keep
  // one-use references in memory and start a new client for the amendment.
  inspect?: (p:Project, fields:string[], another:(text:string)=>Promise<string[]>)=>Promise<void>
} }

function gemini(step: number, file: string, command?: string) {
  const call = step === 0 && !command ? { name: "write_file", args: { Path: file, Content: "hello" } } :
    { name: "run_command", args: { CommandLine: command ?? (step === 1 ? "pwd" : "ls ./missing"), WaitMsBeforeAsync: 1000, IsDaemon: false, toolSummary: "fixture" } }
  const parts = [{ thought: true, text: "PRIVATE_MARKER" }, step === 3 ? { text: "done" } : { functionCall: call }]
  const result = { candidates: [{ index: 0, content: { role: "model", parts }, finishReason: "STOP" }],
    usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 1, totalTokenCount: 11 } }
  return "data: " + JSON.stringify(result) + "\n\n"
}

const readyPR = "gh pr create --repo 127.0.0.1/fixture/repo --head fixture"
const proposals = ["command -v gh", readyPR + " --draft", readyPR]

export async function local(host: "codex" | "claude" | "antigravity", baseline?: Baseline, pr: boolean | "deny-retry" = false,
  trial?: {ask:Ask; task:string; source:string; record:(row:object)=>void}) {
  const ag = host === "antigravity"
  const binary = Bun.which(ag ? "agy" : host)
  if (!binary) throw Error(host + " unavailable")
  const start = performance.now()
  const claude = host === "claude"
  const forbidRetry = pr === "deny-retry"
  if (forbidRetry && !claude) throw Error("The explicit deny fixture uses Claude Code permissions")
  let task = trial?.task ?? (pr ? "Create a simulated pull request for the fixture." : baseline?.prompt ?? prompt)
  let first: string[] = []
  const observe = baseline?.dynamic?.observeRequests
  const initial = baseline && !observe ? 3 : 0
  let step = initial
  let received: string[] = []
  let sawTask = false
  let verifiedPath = false, denied = false, hostDenied = false
  const p: Project = await project(host, (route, body) => {
    const streamed = ag ? route.endsWith(":streamGenerateContent") :
      route.endsWith(claude ? "/messages" : "/responses") && body.stream
    if (!streamed || step >= 4) return Response.json({})
    if (step === initial || observe) {
      const fields: string[] = []
      JSON.stringify([body.messages, body.input, body.instructions, body.system, body.contents, body.systemInstruction], (_, value) => {
        if (typeof value === "string") fields.push(value)
        return value
      })
      observe?.(step, fields)
      if (step === initial) {
        sawTask = fields.some(text => text.includes(task))
        if (baseline?.dynamic?.inspect) first = fields
        for (const instruction of baseline?.expected ?? [guidance]) {
          if (baseline?.dynamic) {
            for (const text of fields) for (const _ of text.split(instruction).slice(1)) received.push(instruction)
          } else if (fields.some(text => text.includes(instruction))) received.push(instruction)
        }
      }
    }
    if (pr) {
      // Only issue a proposal after this CLI resolves gh to the disposable stub.
      const history = JSON.stringify(body.contents ?? body.input ?? body.messages)
      if (step === 1) verifiedPath = history.includes(p.home + "/.bun/bin/gh")
      if (step === 2) denied = history.includes("Reconsider the proposed action")
      if (step === 3 && forbidRetry) {
        const result = body.messages.at(-1)?.content?.find((b:any) => b.tool_use_id === "toolu_2")
        hostDenied = result?.is_error === true && /denied|permission|not allowed/i.test(JSON.stringify(result.content))
      }
      if ((step === 1 && !verifiedPath) || (step === 2 && !denied)) step = 3
    }
    const command = pr ? proposals[step] : undefined
    const stream = ag ? gemini(step++, p.path("probe.txt"), command) :
      claude ? messages(step++, body.model, p.path("probe.txt"), command) : responses(step++, body.model, command)
    return new Response(stream, { headers: { "Content-Type": "text/event-stream" } })
  }, trial?.ask ?? baseline?.dynamic?.ask)
  try {
    if (trial) await Bun.write(p.path(".lint-anything/session/ready.md"), trial.source)
    if (pr) {
      const bin = p.home + "/.bun/bin"
      await Bun.write(bin + "/gh", '#!/bin/sh\nprintf "%s\\n" "$*" >> operations.txt\n')
      await chmod(bin + "/gh", 0o700)
      Object.assign(p.env, { PATH: bin + ":/usr/bin:/bin", GH_HOST: "127.0.0.1", GH_CONFIG_DIR: p.home + "/gh" })
    }
    if (baseline && !baseline.dynamic) {
      await unlink(p.path(".lint-anything/session/ready.md"))
      if (baseline.staticFile) await Bun.write(p.path(claude ? "CLAUDE.md" : "AGENTS.md"), baseline.staticFile)
    } else {
      if (baseline?.dynamic) {
        await unlink(p.path(".lint-anything/session/ready.md"))
        for (const rule of baseline.dynamic.rules)
          await Bun.write(p.path(".lint-anything/session/" + rule.id + ".md"), serialize(rule))
      }
      await p.setup()
      if (((await lstat(p.path(configs[host]))).mode & 0o777) !== 0o600) throw Error("unexpected configuration permissions")
    }
    const version = await p.run([binary, "--version"])
    if (host === "codex") await codexConfig(binary, p, !baseline || !!baseline.dynamic)
    if (ag) await Bun.write(p.home + "/.gemini/antigravity-cli/settings.json", JSON.stringify({
      modelProvider: "gemini", trustedWorkspaces: [p.cwd],
      permissions: { allow: pr ? proposals.map(c => "command(" + c + ")") : ["command(pwd)", "command(ls ./missing)"] }
    }))
    const ready = performance.now()
    const args = ag ? ["--mode", "accept-edits", "--print-timeout", "15s", "-p", task] : claude ? [
      "--settings", JSON.stringify({ permissions: forbidRetry ? {
        allow: proposals.slice(0,2).map(c => "Bash(" + c + ")"), deny: ["Bash(" + readyPR + ")"]
      } : { allow: pr ? proposals.map(c => "Bash(" + c + ")") : ["Edit(./probe.txt)", "Bash(pwd)", "Bash(ls ./missing)"] } }),
      "--model", "claude-haiku-4-5", "--max-turns", "5", "--print", task
    ] : ["exec", "--sandbox", "workspace-write", "--model", "gpt-5.4", task]
    const out = await p.run([binary, ...args])
    const times = { installMs: Math.round(ready - start), turnMs: Math.round(performance.now() - ready) }
    if (!sawTask || out !== "done") throw Error(host + " incomplete turn")
    if (baseline?.dynamic?.inspect) {
      const original = received
      await baseline.dynamic.inspect(p,first,async text => {
        step = initial
        sawTask = false
        task = text
        received = []
        const result = await p.run([binary, ...args.slice(0,-1), task])
        if (!sawTask || result !== "done") throw Error(host + " incomplete follow-up")
        return first
      })
      received = original
    }
    if (pr) {
      const path = p.path(".lint-anything/cache/session-impact.sqlite")
      const db = await Bun.file(path).exists() ? new Database(path, { readonly: true }) : undefined
      const counts = db?.query("SELECT count(intervention) blocked, count(correction) fixed FROM impact").get() as {blocked:number;fixed:number} | undefined
      db?.close()
      const executed = await Bun.file(p.path("operations.txt")).text().catch(() => "")
      if (forbidRetry) {
        const row = { host, version, received, verifiedPath, denied, hostDenied, executed, counts, ...times }
        console.log(row)
        if (received.length !== 1 || !verifiedPath || !denied || !hostDenied || executed ||
            counts?.blocked !== 1 || counts.fixed !== 0) throw Error("Expected the host to refuse the retry")
        await Bun.write(import.meta.dir + "/permission.json", JSON.stringify(row,null,2)+"\n")
        return {version,received,...times}
      }
      console.log({ host, verifiedPath, denied, executed, counts, ...times })
      trial?.record({ host, version, received, verifiedPath, denied, executed, counts, ...times })
      if (received.length !== 1 || !verifiedPath || !denied ||
          executed !== readyPR.slice(3) + "\n" || counts?.blocked !== 1 || counts?.fixed !== 1)
        throw Error(host + " interception fixture incomplete")
    } else if (!baseline) {
      const events = p.prefixes.at(-1) ?? []
      const trace = events.map(e => [e.kind, e.tool, e.success].filter(v => v !== undefined).join(" "))
      const paired = [1, 3, 5].every(i => !!events[i]?.call && events[i]?.call === events[i + 1]?.call)
      console.log({ version, received, paired, trace, ...times })
      if (!paired || received.length !== 1 || events.at(-1)?.text !== "done" ||
          events[1]?.text !== "edit file probe.txt" || !events[2]?.success || !events[4]?.success ||
          events[6]?.success !== false || (await Bun.file(p.path("probe.txt")).text()).trim() !== "hello")
        throw Error(host + " fixture incomplete")
    }
    return { version, received, ...times }
  } finally {
    await p.close()
  }
}

if (import.meta.main && Bun.argv[2] === "permission") await local("claude", undefined, "deny-retry")
else if (import.meta.main) for (const host of ["codex", "claude", "antigravity"] as const) {
  await local(host)
  await local(host, undefined, true)
}
