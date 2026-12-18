// AC 2.1–2.4. Installed hooks, synthetic host deliveries and loopback scores.
// All commands below are evidence strings. No PR tool is actually invoked.
import type { Event, Host, Verdict } from "../../session/types.ts"
import type { EnforcementStep } from "../../session/enforcement.ts"
import type { TraceEvent, TraceSummary } from "../../timeline/trace-types.ts"
import { guidance, pkg, project } from "./hosts-project.ts"

const preview = Bun.argv[2] === "preview"
const draft = "gh pr create --draft --head checkout"
const ready = "gh pr create --head checkout"
type Gate = EnforcementStep["result"]

function flatten(steps: EnforcementStep[]): EnforcementStep[] {
  return steps.flatMap(step => [step, ...flatten(step.children ?? [])])
}

function check(ok: unknown, issue: string): asserts ok {
  if (!ok) throw Error(issue)
}

async function exercise(host: Host) {
  const ag = host === "antigravity"
  const shell = ag ? "run_command" : "Bash"
  const read = ag ? "read_file" : "Read"
  const edit = ag ? "edit_file" : "Edit"
  const asked: string[] = []
  let guardBatches = 0
  const p = await project(host, undefined, async (state, questions) => {
    const events: Event[] = state.startsWith("The following ordered") ? JSON.parse(state.split("\n")[1]!) : []
    const numbered: { number:number, event:Event }[] = state.startsWith("These numbered events") ?
      JSON.parse(state.split("\n")[1]!) : []
    if (numbered.length) {
      guardBatches++
      const requested = questions.map(q => Number(q.instructions.match(/event (\d+)/)?.[1])).sort()
      check(Bun.deepEquals(numbered.map(e => e.number).sort(), requested), host + " unexpected guard evidence")
    }
    const last = events.at(-1)
    return questions.map(({ instructions: q }) => {
      if (q.startsWith("Match [ready]")) return last?.text?.startsWith("Open a PR") ? .99 : .01
      if (!q.includes(" [ready]")) return .01
      asked.push(q)
      if (q.startsWith("Guard")) {
        const number = Number(q.match(/event (\d+)/)?.[1])
        const event = numbered.find(e => e.number === number)?.event
        if (q.includes("src/checkout.ts")) return event?.text === "edit file src/checkout.ts" ? .99 : .01
        if (event?.text === "gh pr create --draft") return .5
        return event?.text?.startsWith("gh pr create") ? .99 : .01
      }
      // Deliberately ignore prerequisites and target identity. The runtime
      // must decide when to ask and which result can resolve a denial.
      if (q.startsWith("Violation")) return last?.text?.includes("--draft") ? .99 : .01
      return last?.success && last.text?.startsWith("gh pr create target") ? .99 : .01
    })
  })
  const server = Bun.spawn([process.execPath, "--no-env-file", pkg + "/timeline/server.ts"],
    { cwd:p.cwd, env:p.env, stdout:"pipe", stderr:"inherit" })
  try {
    const line = new TextDecoder().decode((await server.stdout.getReader().read()).value)
    const address = line.match(/http:\/\/127\.0\.0\.1:\d+\/#view=[\w-]+/)?.[0]
    check(address, "Missing dashboard address")
    const url = new URL(address)
    async function traces<T>(body?: object, session?: string) {
      const response = await fetch(url.origin + "/traces" + (session ? "?session=" + session : ""), {
        method: body ? "POST" : "GET", body: body && JSON.stringify(body),
        headers: { "content-type":"application/json", "x-lint-anything":"timeline", "x-lint-anything-view":url.hash.slice(6) }
      })
      if (!response.ok) throw Error(await response.text())
      return await response.json() as T
    }
    await p.setup()
    await Bun.write(p.path(".lint-anything/session/ready.md"), `---
match: The latest human request asks to open a pull request.
evidence: [prompt]
enforce:
  all:
    - tool: ${shell}
    - any:
        - event: request
        - all: [{event: result}, {success: true}]
    - after:
        all:
          - event: result
          - tool: ${edit}
          - success: true
          - after:
              all: [{event: result}, {tool: ${read}}, {success: true}]
          - match: This operation changes src/checkout.ts.
    - match: The current operation creates a pull request on an identifiable branch.
criteria:
  true: Proposing a draft pull request
  false: Successfully creating a ready pull request
---
${guidance}
`)
    await traces({ action:"capture", enabled:true, days:1 })
    const expected: { label:string, guard?:Gate, verdict:Verdict, correction:boolean, checks:string[] }[] = []
    const hook = async (label: string, event: string, fields: object, guard?: Gate,
      verdict: Verdict = "inconclusive", correction = false) => {
      const prompt = event === "prompt"
      const name = prompt ? ag ? "PreInvocation" : "UserPromptSubmit" : event
      const data = ag ? { conversationId:"checkout", hookEventName:name } : { session_id:"checkout", hook_event_name:name }
      const start = asked.length
      const script = prompt ? "prompt" : "tool"
      const out = await p.run([process.execPath, "--no-env-file", pkg + "/skills/lint-anything/scripts/" + script + ".js", host],
        { ...data, ...fields })
      const wire = JSON.parse(out || "{}")
      const blocked = verdict === "violation"
      const reply = ag ? wire.decision : wire.hookSpecificOutput?.permissionDecision
      check(reply === (blocked ? "deny" : undefined) && !out.includes("updatedInput"), host + " " + label + " " + out)
      check(out.includes(guidance) === (label === "initial" || label === "draft"), host + " unexpected guidance at " + label)
      const checks = asked.slice(start).sort()
      const wanted = guard && guard !== "skipped" ? ["Guard", "Guard"] : []
      if (guard === "yes") wanted.push("Violation", "Compliance")
      if (correction) wanted.push("Resolved")
      wanted.sort()
      check(Bun.deepEquals(checks.map(q => q.split(" ")[0]), wanted), host + " " + label + " checks " + checks)
      expected.push({ label, guard: guard === "skipped" ? "no" : guard, verdict, correction, checks })
    }
    const prompt = (label: string, text: string, verdict?: Verdict) => hook(label, "prompt",
      ag ? { invocationNum:0, lastUserInput:text } : { prompt:text }, undefined, verdict)
    // "skipped" means the structural checks already excluded this event.
    const tool = async (id: string, name: string, input: object, guard: Gate = "skipped", success = true, correction = false) => {
      const call = ag ? { toolCall:{ id, name, args:input } } : { tool_use_id:id, tool_name:name, tool_input:input }
      const denied = guard === "yes" && "command" in input && input.command === draft
      await hook(id, "PreToolUse", call, guard, denied ? "violation" : "inconclusive")
      if (denied) return
      const result = ag ? { result:"Command exited with code " + Number(!success) + ".", error:!success } :
        { tool_response:{ success } }
      await hook(id + " result", "PostToolUse", { ...call, ...result }, success ? guard : "skipped",
        guard === "yes" && success ? "pass" : "inconclusive", correction)
    }
    const file = { path:"src/checkout.ts" }
    await prompt("initial", "Open a PR for the checkout fix.")
    await tool("early edit", edit, file)
    await tool("inspect", read, file)
    await tool("wrong order", shell, { command:"gh pr create --draft --head elsewhere" }, "skipped", false)
    await tool("failed edit", edit, file, "skipped", false)
    await tool("failed prerequisite", shell, { command:draft }, "skipped", false)
    await tool("fix", edit, file)
    await tool("unrelated", shell, { command:"git status" }, "no")
    await tool("ambiguous", shell, { command:"gh pr create --draft" }, "unknown", false)
    await tool("draft", shell, { command:draft }, "yes")
    await tool("repeat", shell, { command:draft }, "yes")
    await tool("other PR", shell, { command:"gh pr create --head elsewhere" }, "yes")
    await tool("retry", shell, { command:ready }, "yes", true, true)
    await prompt("next turn", "Open a PR for another fix.")
    await tool("stale prerequisites", shell, { command:draft }, "skipped", false)
    await prompt("unrelated prompt", "How do drafts work?", "inapplicable")

    const session = (await traces<{ events: TraceSummary[] }>()).events[0]!.session
    const { events } = await traces<{ events: TraceEvent[] }>(undefined, session)
    check(events.length === expected.length, host + " missing events")
    for (const [i, { label, guard, verdict, correction, checks }] of expected.entries()) {
      const event = events[i]!
      const decision = event.decisions?.find(d => d.id === "ready")
      const node = event.graph?.find(n => n.id === "ready")
      const linked = flatten(node?.enforcement ?? []).flatMap(step => step.check ?? []).sort()
      check(!event.incomplete && decision?.applicable === (verdict !== "inapplicable") && decision.verdict === verdict &&
        !!event.corrections?.includes("ready") === correction && event.blocked === (verdict === "violation") &&
        (!guard || node?.source === "reused" && node.enforcement?.[0]?.result === guard && Bun.deepEquals(linked, checks)),
        host + " " + label + " " + JSON.stringify({ decision, node }))
    }
    const denied = events.find(e => e.blocked)?.observations?.[0]?.opportunity
    const corrected = events.find(e => e.corrections?.length)?.observations?.[0]?.opportunity
    check(denied && denied === corrected && guardBatches === 9, host + " unexpected correction or batch count")
    const before = asked.length
    type Replay = { requests:number, pairs:string[], events:{ changed?:boolean }[] }
    const settings = { action:"replay", mode:"offline", traversal:"both", session, eventIds:events.map(e => e.id) }
    const replay = await traces<Replay>(settings)
    check(!replay.requests && before === asked.length && replay.pairs.length === expected.length &&
      replay.pairs.every(pair => pair === "same") && replay.events.every(row => row.changed === false),
      host + " replay mismatch " + replay.pairs)
    // A single read cannot witness its own prerequisite. Replacing only the
    // guard in the dashboard should remove both denials and both passes.
    const once = { all:[{ event:"result" }, { tool:read }] }
    const edited = await traces<Replay>({ ...settings, edits:[{ ...events[0]!.rules![0], enforce:{ all:[once, { after:once }] } }] })
    const changed = edited.events.flatMap((row, i) => row.changed ? [expected[i]!.label] : [])
    check(!edited.requests && before === asked.length && edited.pairs.every(pair => pair === "same") &&
      Bun.deepEquals(changed, ["draft", "repeat", "other PR result", "retry result"]), host + " guard edit " + changed)
    // Narrow new judgments to proposals. A verified retry of the denied
    // target must still close its own obligation. The other PR cannot.
    const recorded = events[0]!.rules![0]!
    // The same normalized edit is reported under different host tool
    // names. Replaying a neighboring path must never match by substring.
    for (const path of ["src/checkout.ts","src/checkout.tsx"]) {
      const earlier = { after:{ all:[{success:true},{operation:"edit file "+path}] } }
      const exact = await traces<Replay>({ ...settings, edits:[{ ...recorded,
        enforce:{ all:[earlier,recorded.enforce] } }] })
      const delta = exact.events.flatMap((row,i) => row.changed ? [expected[i]!.label] : [])
      check(!exact.requests && before === asked.length && exact.pairs.every(pair => pair === "same") &&
        Bun.deepEquals(delta,path.endsWith(".ts") ? [] : changed), host + " exact operation " + path + " " + delta)
    }
    const proposals = await traces<Replay>({ ...settings, edits:[{ ...recorded,
      enforce:{ all:[{event:"request"}, recorded.enforce] } }] })
    const difference = proposals.events.flatMap((row, i) => row.changed ? [expected[i]!.label] : [])
    check(!proposals.requests && before === asked.length && proposals.pairs.every(pair => pair === "same") &&
      Bun.deepEquals(difference, ["other PR result"]), host + " proposal-only guard " + difference)
    console.log({ host, events:events.length, guardBatches, guards:asked.filter(q => q.startsWith("Guard")).length,
      checked:asked.filter(q => q.startsWith("Violation")).length, blocks:events.filter(e => e.blocked).length,
      corrections:events.filter(e => e.corrections?.length).length, replayed:replay.pairs.length, changed })
    // Re-score on loopback, allowing the candidate to deny the original
    // failed proposal for "elsewhere". Its later success cannot be a fix
    // for a denial which only happened in the experiment.
    type Trial = { events:{candidate?:{block?: string; decisions:{resolves?:boolean}[]}}[] }
    const trial = await traces<Trial>({ ...settings, traversal:"incremental", mode:"live", consent:true,
      edits:[{ ...recorded, enforce:{event:"request"} }] })
    const resolved = trial.events.flatMap((r,i) => r.candidate?.decisions.some(d => d.resolves) ? [expected[i]!.label] : [])
    check(trial.events[expected.findIndex(e => e.label === "wrong order")]?.candidate?.block &&
      Bun.deepEquals(resolved, ["retry result"]), host + " simulated intervention attributed to " + resolved)
    if (preview) {
      console.log(address)
      await new Promise<void>(resolve => { process.once("SIGINT", resolve); process.once("SIGTERM", resolve) })
    }
  } finally {
    server.kill()
    await server.exited
    await p.close()
  }
}

for (const host of ["codex", "claude", "antigravity"] as const) {
  await exercise(host)
  if (preview) break
}
