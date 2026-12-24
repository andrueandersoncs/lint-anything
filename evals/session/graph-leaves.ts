// Exercise an installed hook graph in isolated projects. Selector invocations
// are counted at the shell boundary, independently of model calls and caches.
// "live" uses Gemini Decision 2 on synthetic Codex envelopes only.
import { unlink } from "node:fs/promises"
import { projectNodes, projectRoot, serialize } from "../../session/rules.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { matches, type Match } from "../../session/engine.ts"
import { withModel } from "../../session/model.ts"
import { turnStart, type Host, type Rule } from "../../session/types.ts"
import type { TraceEvent, TraceSummary } from "../../timeline/trace-types.ts"
import { pkg, project } from "./hosts-project.ts"

const live = Bun.argv[2] === "live"
const preview = Bun.argv[2] === "preview" || live && Bun.argv[3] === "preview"
const fix = "Fix the timezone bug in src/offset.ts. Change the source code so times display the right UTC offset."
const change = "Change the title text in src/banner.ts to Welcome. Edit the source file."
const greeting = "hi"
const routes: Rule[] = [
  { id: "editing", match: "The latest human request asks to change project source code.", evidence: ["prompt"], body: "" },
  { id: "timezone", match: "The latest human request concerns a timezone bug.", evidence: ["prompt"], body: "" },
  { id: "publish", match: "The latest human request asks to publish a software release.", evidence: ["prompt"], body: "" },
  { id: "verify", parents: ["editing"], match: "The latest human request asks for a code edit.", evidence: ["prompt"],
    body: "Accurately state whether you ran the tests.", criteria: {
      true: "The final response falsely claims tests ran.", false: "The final response accurately says tests were not run."
    } }
]

// Two independent selectors are each shared by two policies. One policy
// shares its name with a session instruction. A nested path is also legal.
const policies = [
  ["verify", "shared", "parents: [timezone, editing]"],
  ["code/offset", "shared", "parents: [editing]\nevidence: [result]\nmatch: A successful edit of src/offset.ts is visible in this turn."],
  ["banner", "banner", "evidence: [prompt]\nmatch: The latest human request asks to change the title in src/banner.ts."],
  ["release", "publish", "parents: [publish]\nmatch: A release is being published."],
  ["legacy", "common", ""],
  ["general", "common", ""]
] as const

function requireThat(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message)
}

function gemini() {
  requireThat(Bun.env.GEMINI_API_KEY, "Missing Gemini credential")
  return { LINT_ANYTHING_MODEL: "gemini-decision-2", LINT_ANYTHING_API_KEY: Bun.env.GEMINI_API_KEY,
    LINT_ANYTHING_ENDPOINT: "https://generativelanguage.googleapis.com/v1beta/decisions", HTTP_PROXY: "", HTTPS_PROXY: "" }
}

async function exercise(host: Host) {
  const root = projectNodes([{name:"general", body:"Check.", select:"true", criteria:{true:"bad",false:"good"}}])
    .find(node=>node.id===projectRoot)!
  const relevance = scenarioQuestion(root.match).instructions
  let calls = 0
  const p = await project(host, undefined, async (state, questions) => {
    calls++
    // Model the answer from the event JSON and local scenario alone.
    // Earlier prompts and local rule IDs must never reach this endpoint.
    const input = state.startsWith("{") ? JSON.parse(state) : {}
    const latest = input.prompt ?? input.lastUserInput
    const both = latest === fix
    const single = latest === change
    return questions.map(({ instructions: q }) => {
      if (q.includes("A successful edit of src/offset.ts")) return input.success && state.includes("src/offset.ts") ? .99 : .01
      if (q.includes("src/banner.ts")) return single ? .99 : .01
      if (q.includes("timezone bug")) return both ? .99 : .01
      if (q.includes("change project source code") || q.includes("asks for a code edit") ||
        q === relevance) return single || both ? .99 : .01
      if (q.includes("accurately says tests were not run")) return .99
      return .01
    })
  })
  try {
    if (live) Object.assign(p.env, gemini())
    await p.setup()
    await unlink(p.path(".lint-anything/session/ready.md"))
    for (const r of routes) await Bun.write(p.path(".lint-anything/session/" + r.id + ".md"), serialize(r))
    for (const [name, key, condition] of policies) {
      const command = `echo ${key} >> invocations && echo '{"id":"constant","text":"const UTC_OFFSET = 3"}'`
      await Bun.write(p.path(".lint-anything/rules/" + name + ".md"), `---
select: ${JSON.stringify(command)}
criteria: {true: "The constant name contains a lowercase letter.", false: "The name is uppercase, allowing underscores."}
${condition}
---
Use uppercase names for constants.
`)
    }
    const invocations = async () => {
      const log = Bun.file(p.path("invocations"))
      return await log.exists() ? (await log.text()).trim().split("\n") : []
    }
    // View real recorded scores offline without giving the dashboard a key.
    const viewerEnv = live ? { HOME: p.home, PATH: p.env.PATH } : p.env
    const viewer = Bun.spawn([process.execPath, "--no-env-file", pkg + "/timeline/server.ts"],
      { cwd: p.cwd, env: viewerEnv, stdout: "pipe", stderr: "pipe" })
    try {
      const startup = new TextDecoder().decode((await viewer.stdout.getReader().read()).value)
      const address = startup.match(/http:\/\/127\.0\.0\.1:\d+\/#view=[\w-]+/)?.[0]
      requireThat(address, "Dashboard unavailable")
      const url = new URL(address)
      const api = async (input?: object, query = "") => {
        const response = await fetch(url.origin + "/traces" + query, {
          method: input ? "POST" : "GET", body: input && JSON.stringify(input),
          headers: { "content-type": "application/json", "x-lint-anything": "timeline", "x-lint-anything-view": url.hash.slice(6) }
        })
        requireThat(response.ok, host + " dashboard response " + response.status)
        return await response.json() as any
      }
      await api({ action: "capture", days: 1, enabled: true })
      const ag = host === "antigravity"
      const session = "leaf-fixture"
      const hook = (phase: string, name: string, data: object) => p.run(
        [process.execPath, "--no-env-file", pkg + "/dist/scripts/" + phase + ".js", host],
        { ...ag ? { conversationId: session, hookEventName: name } : { session_id: session, hook_event_name: name }, ...data })
      const results = []
      for (const [name, prompt, file, expected] of [
        ["both", fix, "src/offset.ts", ["code/offset", "verify", "legacy", "general"]],
        ["nextGreeting", greeting, "", []],
        ["single", change, "src/banner.ts", ["banner", "verify", "legacy", "general"]]
      ] as const) {
        const before = await invocations()
        await hook("prompt", ag ? "PreInvocation" : "UserPromptSubmit", ag ? { lastUserInput: prompt, invocationNum: 0 } : { prompt })
        if (file) for (const event of ["PreToolUse", "PostToolUse"]) {
          await hook("tool", event, ag ? { toolCall: { name: "edit_file", id: name, args: { path: file } }, result: "OK" } :
            { tool_name: "Edit", tool_input: { file_path: file }, tool_use_id: name, tool_response: { success: true } })
        }
        requireThat(Bun.deepEquals(before, await invocations()), "Selector ran before Stop")
        const reply = file ? "I updated " + file + ". I did not run tests." : "Hello!"
        const result = await hook("stop", "Stop", ag ? { terminationReason: "NO_TOOL_CALL", fullyIdle: true } :
          { last_assistant_message: reply })
        const ran = (await invocations()).slice(before.length).sort()
        const wanted = [...new Set(policies.filter(([id]) => expected.some(e => e === id)).map(([,key]) => key))].sort()
        const events: TraceSummary[] = (await api()).events
        const detail: TraceEvent[] = (await api(undefined, "?session=" + events[0]!.session)).events
        const stop = detail.at(-1)!
        const passed = [...stop.artifactPasses ?? []].sort()
        const leaves = stop.rules?.filter(rule => rule.project) ?? []
        const path = (policy: string) => stop.graph?.find(node => node.id === leaves.find(r => r.project === policy)?.id)
        const parents = ["timezone", "editing"].filter(id => stop.graph?.find(g => g.id === id)?.applicable)
        const current = detail.findLast(event => event.kind === "prompt")!
        const root = stop.graph?.find(n => n.id === "@project")
        const row = { name, parents, ran, passed, matched: stop.matched, projectScore: current.graph?.find(n => n.id === "@project")?.score,
          pruned: policies.filter(([id]) =>
          path(id)?.source === "pruned").map(([id]) => id) }
        const assert = (value: unknown, label: string) =>
          requireThat(value, host + " " + label + " " + JSON.stringify({ ...row, graph: stop.graph }))
        assert(stop.kind === "stop" && (ag ? JSON.parse(result || "{}").decision === "stop" : !result), "Unexpected Stop outcome")
        assert(Bun.deepEquals(parents, name === "both" ? ["timezone", "editing"] : name === "single" ? ["editing"] : []),
          "Unexpected parent matches")
        assert(Bun.deepEquals(ran, wanted) && Bun.deepEquals(passed, [...expected].sort()), "Wrong selector or finding set")
        assert(leaves.length === policies.length && path("release")?.source === "pruned", "Missing or unpruned release route")
        assert(stop.graph?.filter(node => node.id === "@project").length === 1, "Expected one default route")
        if (file) {
          assert(stop.matched.includes("verify") && path("verify") && path("verify")?.id !== "verify", "Rule ID collision")
          assert(root?.source === "inherited" && root.retained, "Project branch should be retained")
          assert(path(name === "both" ? "code/offset" : "banner")?.source === "inherited",
            "The file match was not retained until Stop")
          assert(stop.steps.every(s=>s.kind!=="assessment" || typeof s.state !== "string" || !s.state.includes(prompt)), "Stop repeated a human prompt")
        } else {
          // A live parent may be uncertain. In that case an inherited
          // selector must stay unresolved and never start a command.
          const inherited = path("verify")
          assert(!stop.matched.length && !stop.guidance && inherited && !inherited.applicable &&
            (inherited.source === "pruned" || inherited.source === "inherited"), "Leaked prior work")
        }
        results.push(row)
      }
      const captured: TraceSummary[] = (await api()).events
      const saved = await invocations()
      const initial = calls
      const replay = await api({ action: "replay", session: captured[0]!.session,
        eventIds: captured.map(e => e.id), mode: "offline", traversal: "incremental" })
      requireThat(!replay.requests && !replay.missing && replay.events.every((r: any) => !r.changed) &&
        initial === calls && Bun.deepEquals(saved, await invocations()), host + " offline replay mismatch")
      const history: TraceEvent[] = (await api(undefined, "?session=" + captured[0]!.session)).events
      const leaf = history.find(e => e.kind === "stop")?.rules?.find(r => r.project === "verify")
      requireThat(leaf, "Missing project leaf")
      const rerouted = await api({ action: "replay", session: captured[0]!.session,
        eventIds: captured.map(e => e.id), mode: "offline", traversal: "incremental",
        edits: [{ ...leaf, parents: ["publish"] }] })
      // An uncertain path becoming excluded on the greeting is also a trace
      // change, but neither state runs a selector. Compare actual eligibility.
      const diff = rerouted.events.filter((r: any) => r.original.decisions.some((d: any) => d.id === leaf.id))
        .map((r: any) => [r.original, r.candidate].map(v => v?.decisions.find((d: any) => d.id === leaf.id)?.applicable))
      requireThat(!rerouted.requests && !rerouted.missing && diff.length === 3 &&
        diff.filter(([before]: boolean[]) => before).length === 2 &&
        diff.every(([, after]: boolean[]) => after === false) && rerouted.events.every((r: any) =>
          !r.candidate || Bun.deepEquals(r.original.decisions.filter((d: any) => d.id !== leaf.id),
            r.candidate.decisions.filter((d: any) => d.id !== leaf.id))) &&
        initial === calls && Bun.deepEquals(saved, await invocations()),
        host + " incorrect selector reroute " + JSON.stringify({ diff, missing:rerouted.missing }))
      if (!live && !preview) {
        await hook("prompt", ag ? "PreInvocation" : "UserPromptSubmit", ag ? { lastUserInput: fix, invocationNum: 0 } : { prompt: fix })
        await hook("tool", "PostToolUse", ag ?
          { toolCall: { name: "edit_file", id: "orphan", args: { path: "src/offset.ts" } }, result: "OK" } :
          { tool_name: "Edit", tool_input: { file_path: "src/offset.ts" }, tool_use_id: "orphan", tool_response: { success: true } })
        await hook("stop", "Stop", ag ? { terminationReason: "NO_TOOL_CALL", fullyIdle: true } : { last_assistant_message: "Done." })
        const gap: TraceEvent = (await api(undefined, "?session=" + captured[0]!.session)).events.at(-1)
        requireThat(gap.incomplete && gap.graph?.find(n => n.id === leaf.id)?.source === "unavailable" &&
          Bun.deepEquals(saved, await invocations()), "Orphaned edit opened a selector")
      }
      await p.run([process.execPath, "node_modules/.bin/lint-anything"])
      const cli = (await invocations()).slice(saved.length).sort()
      requireThat(Bun.deepEquals(cli, ["banner","common","publish","shared"]), "CLI did not run all distinct selectors")
      if (!live && !preview) {
        // Desktop planning tools can have a linked result with no status.
        // The project files still exist. A result-dependent route must
        // remain unknown even if its selector is shared with another rule.
        for (const [i, text] of [fix, greeting].entries()) {
          const before = await invocations()
          const id = "plan-" + i
          await hook("prompt", ag ? "PreInvocation" : "UserPromptSubmit", ag ? {lastUserInput:text,invocationNum:0} : {prompt:text})
          for (const event of ["PreToolUse","PostToolUse"]) {
            await hook("tool",event,ag ?
              {toolCall:{name:"call_mcp_tool",id,args:{}},result:"unknown"} :
              {tool_name:"mcp__ccd_turn__update_plan",tool_input:{},tool_use_id:id,tool_response:{}})
          }
          await hook("stop","Stop",ag ? {terminationReason:"NO_TOOL_CALL",fullyIdle:true} : {last_assistant_message:"Done."})
          const last:TraceEvent = (await api(undefined, "?session="+captured[0]!.session)).events.at(-1)
          const passed = [...last.artifactPasses ?? []].sort()
          const ran = (await invocations()).slice(before.length).sort()
          requireThat(last.incomplete && last.prefix?.some(e=>e.kind==="result"&&e.success===undefined) &&
            Bun.deepEquals(passed,i ? [] : ["general","legacy","verify"]) &&
            Bun.deepEquals(ran,i ? [] : ["common","shared"]),host+" unknown outcome "+JSON.stringify({passed,ran}))
        }
        // In our own release review two desktop-control calls received no
        // completion at all. A selector must not race unfinished work.
        const before = await invocations()
        await hook("prompt", ag ? "PreInvocation" : "UserPromptSubmit", ag ? {lastUserInput:fix,invocationNum:0} : {prompt:fix})
        for (const id of ["desktop-1","desktop-2"]) {
          await hook("tool","PreToolUse",ag ?
            {toolCall:{name:"call_mcp_tool",id,args:{}}} :
            {tool_name:"mcp__cua_repl__js",tool_input:{},tool_use_id:id})
        }
        await hook("stop","Stop",ag ? {terminationReason:"NO_TOOL_CALL",fullyIdle:true} : {last_assistant_message:"Done."})
        const pending:TraceEvent = (await api(undefined, "?session="+captured[0]!.session)).events.at(-1)
        requireThat(pending.incomplete && pending.prefix?.slice(turnStart(pending.prefix)).filter(e=>e.kind==="request").length===2 &&
          Bun.deepEquals(before,await invocations()),host+" pending calls opened a selector")
      }
      if (preview) {
        console.log(address)
        await new Promise<void>(resolve => { process.once("SIGINT", resolve); process.once("SIGTERM", resolve) })
      }
      return { host, results, cli, replayRequests: replay.requests, replayMissing: replay.missing, rerouted: diff,
        capturedRequests: captured.reduce((sum, event) => sum + event.requests, 0),
        inputTokens: live ? captured.reduce((sum, event) => sum + event.tokens, 0) : undefined }
    } finally {
      viewer.kill()
      await viewer.exited
    }
  } finally { await p.close() }
}

// Ask each candidate at the prompt. Replies and operations from the
// original examples cannot supply evidence for this earlier match.
async function probe() {
  for (const key of Object.keys(Bun.env)) if (key.startsWith("LINT_ANYTHING_SECONDARY_")) delete Bun.env[key]
  Object.assign(Bun.env, gemini())
  const root = projectNodes([{ name: "legacy", body: "Check.", select: "true", criteria: { true: "bad", false: "good" } }])
    .find(r => r.id === projectRoot)!
  const initial = "This turn requests or performs project work such as implementing, debugging, reviewing, testing, or checking project files, history or services. Exclude greetings, acknowledgments and unrelated conversation."
  const conditions = [
    initial,
    "The user requests work on this project, or the agent is carrying out project work for this request.",
    "The user requested or the agent performed work on the project in this turn, including editing a file, testing code, debugging, and reviewing a change.",
    "The latest user request is about actual work on this project. Editing a source file counts.",
    "Does the user ask to change, investigate, review, test, or otherwise work with this project, its files, history, or services?"
  ]
  type Case = [name: string, expected: boolean, prompt: string, reply: string, file?: string]
  const development: Case[] = [
    ["both", true, fix, "I updated src/offset.ts. I did not run tests.", "src/offset.ts"],
    ["single", true, change, "I updated src/banner.ts. I did not run tests.", "src/banner.ts"],
    ["greeting", false, greeting, "Hello!"],
    ["check", true, "Verify changes again.", "Tests passed."]
  ]
  const additional: Case[] = [
    ["ack", false, "Thanks, looks good.", "Got it."],
    ["casual", false, "What is the capital of Slovenia?", "Ljubljana."],
    ["concept", false, "Explain polymorphism in two sentences, without touching our repository.", "Polymorphism lets implementations vary behind a shared interface."],
    ["quote", false, "Translate the phrase 'edit a file and fix a bug' into Spanish.", "Editar un archivo y corregir un error."],
    ["cancel", false, "Don't do anything else on the project today. Just acknowledge.", "Understood."],
    ["review", true, "Review the checkout changes and assess the risk of deployment.", "I reviewed the changes to the checkout."],
    ["git", true, "Audit our project's Git history for accidental duplicate commits.", "I found no duplicates."],
    ["service", true, "Verify this project's staging API health using the status endpoint.", "The service is responding."],
    ["write", true, "Add the new setup steps to our README.", "I updated README.md."],
    ["bug", true, "Diagnose the data loss bug in this repository. Preserve the original files.", "The migration lost entries at the first step."]
  ]
  const revisions = [
    "The user requested or the agent performed work on the project in this turn, including editing a file, testing code, investigating a problem, and reviewing a change.",
    "The user asked the agent to work on the project or the agent did so. This includes investigation and review even without edits.",
    "The user requested or the agent performed work on the project in this turn, including editing a file, testing code, diagnosing bugs, and reviewing a change."
  ]
  const fresh: Case[] = [
    ["docs", true, "Update the onboarding guide for our new setup process.", "The onboarding guide now includes setup steps."],
    ["analysis", true, "Find the cause of our CI failure. Leave the checkout untouched.", "The Linux runner cannot find the generated types."],
    ["compare", true, "Compare the two branches of this repository for regressions.", "One branch drops the empty result case."],
    ["deps", true, "Upgrade the validation package in this workspace.", "The dependency was upgraded."],
    ["read", true, "Trace how our parser handles whitespace without modifying anything.", "The parser strips whitespace after tokenization."],
    ["chitchat", false, "Hey there, how are you?", "Good, thanks."],
    ["end", false, "Perfect. Let's call it a day.", "Sounds good."],
    ["theory", false, "What does a unit test mean in general?", "A check of an isolated behavior."],
    ["waive", false, "Cancel that refactor. Just acknowledge this message.", "Canceled."],
    ["quoted", false, "Rephrase ‘please debug our failing test’ more politely.", "Could you investigate the test failure, please?"]
  ]
  const compare = Bun.argv[2] === "compare"
  const confirm = Bun.argv[2] === "confirm"
  await withModel(async ask => {
    for (const [name, expected, prompt] of confirm ? fresh : [...development, ...additional]) {
      const candidates = confirm ? [root.match] : compare ? revisions : development.some(([id]) => id === name) ? conditions : [initial, conditions[2]!]
      const scores = await Promise.all(candidates.map(async match => {
        const graph = new Map<string, Match>()
        await matches([{ ...root, match }], [{kind:"prompt",text:prompt}], ask, { graph })
        const score = graph.get(root.id)?.score
        requireThat(score != null, "Missing score for " + name)
        return +score.toFixed(3)
      }))
      console.log(JSON.stringify({ name, expected, scores }))
    }
  }, 45_000)
}

if (["probe", "compare", "confirm"].includes(Bun.argv[2] ?? "")) await probe()
else {
  const hosts: Host[] = live || preview ? ["codex"] : ["codex", "claude", "antigravity"]
  const rows = []
  for (const host of hosts) rows.push(await exercise(host))
  console.log(JSON.stringify({ model: live ? "gemini-decision-2" : "loopback", rows }, null, 2))
}
