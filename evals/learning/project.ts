// Exercise the packed install in a disposable project, including real CLI
// and hook subprocesses. No agent configuration in this checkout is changed.
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { version } from "../../package.json"

const archive = resolve(`andrueandersoncs-lint-anything-${version}.tgz`)
const cwd = await realpath(await mkdtemp(join(tmpdir(), "lint-anything project-")))
const pkg = "node_modules/@andrueandersoncs/lint-anything"
const scripts = pkg + "/skills/lint-anything/scripts"
const root = ".lint-anything"
const draft = root + "/drafts/pricing"
const skill = "skills/lint-anything/examples/thin-routes"
const policy = await Bun.file(skill + ".md").text()
const dev = await Bun.file(skill + ".json").json()
const fresh = {
  path: "src/routes/freight.ts",
  before: {
    line: 1,
    source: "export function freight(cart) { const fee = cart.priority ? 25 : 8; return Response.json({ fee }) }"
  },
  after: {
    line: 1,
    source: "export function freight(cart) { const fee = pricing.freight(cart); return Response.json({ fee }) }"
  }
}
const file = (path: string) => Bun.file(join(cwd, path))
const write = (path: string, value: unknown) =>
  Bun.write(file(path), typeof value === "string" ? value : JSON.stringify(value))
async function snapshot() {
  const paths = new Map<string, string>()
  for await (const path of new Bun.Glob("**/*").scan({ cwd, dot: true })) {
    if (path.startsWith("node_modules/") || path.startsWith(".git/")) continue
    paths.set(path, Bun.hash(await file(path).arrayBuffer()).toString())
  }
  return paths
}
async function lintChanges(command: string[]) {
  const initial = await snapshot()
  const result = await run(command)
  const end = await snapshot()
  const files = [...new Set([...initial.keys(), ...end.keys()])].filter((path) => initial.get(path) !== end.get(path)).sort()
  return { ...result, files }
}

const start = () => run(["bun", scripts + "/prompt.js"], { hook_event_name: "SessionStart" })
async function candidate(id: string) {
  const text = await file(root + "/candidates/" + id + ".md").text()
  const metadata = Bun.YAML.parse(text.split("---")[1]!) as {
    status: string
    sessions: string[]
    lastSupported: string
    expires: string
  }
  if (!metadata.lastSupported || !metadata.expires) throw new Error("No visible dates")
  return metadata
}
const run = async (cmd: string[], input?: object, env = process.env) => {
  const child = Bun.spawn(cmd, { cwd, env, stdin: new Blob([JSON.stringify(input ?? {})]), stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, status] = await Promise.all([child.stdout.text(), child.stderr.text(), child.exited])
  console.log(cmd.at(-1), status, stdout.trim(), stderr.trim())
  return { stdout, stderr, status }
}

try {
  await write("package.json", { private: true })
  await run(["git", "init", "-q"])
  await run(["bun", "add", "-d", archive])
  await write(root + "/rules/pricing.md", policy)
  await write(dev.path, dev.before.source)
  const cli = ["bunx", "lint-anything"]
  const before = await lintChanges(cli)
  await rm(join(cwd, root, "cache"), { recursive: true, force: true })
  const commands: Record<string, string> = {}
  for (const agent of ["codex", "claude"]) {
    const config = agent === "codex" ? ".codex/hooks.json" : ".claude/settings.json"
    await write(config, { hooks: { Stop: [{ hooks: [{ type: "command", command: "echo unrelated" }] }] } })
    for (let i = 0; i < 2; i++) await run(["bun", pkg + "/setup.js", agent])
    const { hooks } = await file(config).json()
    console.log(agent, JSON.stringify(hooks))
    if (
      hooks.Stop.length !== 2 ||
      hooks.Stop[0].hooks[0].command !== "echo unrelated" ||
      hooks.UserPromptSubmit.length !== 1 ||
      hooks.SessionStart.length !== 1
    )
      throw new Error("Hook configuration mismatch")
    commands[agent] = hooks.UserPromptSubmit[0].hooks[0].command
  }
  const after = await lintChanges(cli)
  console.log("CLI changes", after.files)
  if (JSON.stringify(before) !== JSON.stringify(after) || after.status !== 1) throw new Error("CLI mismatch")
  console.log("identical CLI", true)
  await rm(join(cwd, root, "rules"), { recursive: true })
  const event = {
    hook_event_name: "UserPromptSubmit",
    session_id: "checkout",
    prompt: "Move the checkout discount into the pricing service. Routes must never decide discounts."
  }
  // Exercise the installed commands against Clef and a failing local endpoint.
  const requests: string[] = []
  const unavailable = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(request) {
      const { state } = await request.json() as { state: string }
      if (state.includes("Latest human message:")) requests.push(state)
      return new Response(null, { status: 400 })
    }
  })
  try {
    const env = { ...process.env, LINT_ANYTHING_ENDPOINT: unavailable.url.href, LINT_ANYTHING_MODEL: "offline" }
    const transcript_path = join(cwd, "conversation.jsonl")
    for (const [agent, command] of Object.entries(commands)) {
      const message = { role: "assistant", content: "I changed src/routes/checkout.ts: " + dev.before.source }
      const records = agent === "codex"
        ? [{ type: "session_meta", payload: { id: event.session_id, cwd } }, { type: "response_item", payload: message }, { type: "function_call_output", output: "unrelated shell output" }]
        : [{ type: "assistant", message, sessionId: event.session_id, cwd }, { role: "user", content: [{ type: "tool_result", content: "unrelated shell output" }] }]
      await write("conversation.jsonl", records.map(r => JSON.stringify(r)).join("\n"))
      const cmd = ["sh", "-c", command]
      const initial = await snapshot()
      const correction = await run(cmd, event)
      const { hookEventName, additionalContext } = JSON.parse(correction.stdout).hookSpecificOutput
      const token = new Bun.CryptoHasher("sha256").update(event.session_id).digest("hex").slice(0, 16)
      if (correction.status || correction.stderr || hookEventName !== event.hook_event_name ||
        !additionalContext.includes("Draft a rule") || !additionalContext.includes("Before editing") ||
        !additionalContext.includes(token)) throw new Error("Expected drafting guidance without a transcript")
      const routine = await run(cmd, { ...event, transcript_path, prompt: "Run the checkout tests" })
      if (routine.status || routine.stderr || routine.stdout) throw new Error("Unexpected guidance for routine task")
      const outage = await run(cmd, { ...event, transcript_path }, env)
      const state = requests.at(-1)
      if (outage.status || outage.stderr || outage.stdout || !state?.includes(event.prompt) ||
        !state.includes(dev.before.source) || state.includes("unrelated shell output"))
        throw new Error("Detector failure or transcript filtering mismatch")
      const end = await snapshot()
      if (initial.size !== end.size || [...initial].some(([path, value]) => end.get(path) !== value))
        throw new Error("Prompt hook changed project files")
    }
    if (requests.length !== 2) throw new Error("Expected an outage request for each client")
    console.log("Selective guidance and silent fallback verified for both clients")
  } finally {
    unavailable.stop(true)
  }
  const proposal = {
    id: "pricing",
    principle: "Delegate pricing to the pricing service",
    example: dev.path,
    scope: "Pricing decisions in HTTP route handlers",
    rationale: "Avoid discount drift",
    conflict: false
  }
  const record = ["bun", scripts + "/candidates.js"]
  for (const session of ["aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa", "aaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbb"]) {
    await run(record, { ...proposal, session })
    const c = await candidate("pricing")
    if (c.status !== "pending" || c.sessions.length !== (session.startsWith("a") ? 1 : 2))
      throw new Error("Session count mismatch")
  }
  await write(draft + "/evidence/aaaaaaaaaaaaaaaa-checkout.json", { ...dev, cases: [] })
  await write(draft + "/evidence/bbbbbbbbbbbbbbbb-delivery.json", {
    path: dev.cases[0].path,
    before: { source: dev.cases[0].source, line: 2 },
    after: { source: "export function delivery(order) { return Response.json({ fee: pricing.fee(order) }) }", line: 1 }
  })
  await write("AGENTS.md", "Use the formatting settings in the editor config.")
  await write(dev.path, dev.after.source)
  await write(draft + "/examples.json", dev)
  await write(draft + "/final.json", fresh)
  const review = ["bun", scripts + "/review.js"]
  const decision = { name: "pricing", correction: proposal.principle, candidate: "pricing", guide: "AGENTS.md" }
  await write(draft + "/policy.md", policy)
  // Verify without written guidance in the installed package, then restore
  // the same pending record for the guided comparison below.
  const recordPath = root + "/candidates/pricing.md"
  const originalRecord = await file(recordPath).text()
  const implicit = { ...decision, guide: undefined }
  // An outage during the unguided scope check must preserve the pending rule.
  // Inspect the request here, before replay sends the actual examples.
  await write(recordPath, originalRecord + "\nPrivate annotation for the maintainer\n")
  let scopeRequest = ""
  const offline = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    async fetch(req) {
      scopeRequest = await req.text()
      return new Response(null, { status: 400 })
    }
  })
  try {
    const blocked = await run(review, implicit, {
      ...process.env, LINT_ANYTHING_ENDPOINT: offline.url.href, LINT_ANYTHING_MODEL: "offline"
    })
    if (!blocked.status || (await candidate("pricing")).status !== "pending" ||
        await file(root + "/rules/pricing.md").exists()) throw new Error("Activated without checking scope")
    if (!scopeRequest.includes(proposal.scope) || !scopeRequest.includes(proposal.rationale) ||
        ["Private annotation", "aaaaaaaaaaaaaaaa", dev.path, "editor config"].some(s => scopeRequest.includes(s)))
      throw new Error("Unexpected context during scope review")
  } finally {
    offline.stop(true)
  }
  const verified = await run(review, implicit)
  if (verified.status || (await candidate("pricing")).status !== "promoted" ||
      !(await file(root + "/rules/pricing.md").exists()) || !(await file(root + "/examples/pricing.json").exists()))
    throw new Error("Unwritten convention failed verification")
  await write(recordPath, originalRecord)
  for (const path of ["rules/pricing.md", "examples/pricing.json"]) await rm(join(cwd, root, path))
  const unrelated = await run(review, decision)
  if (!unrelated.status || !unrelated.stderr.includes("corroborate") || (await file(root + "/rules/pricing.md").exists()))
    throw new Error("Unrelated guide accepted or wrong failure")
  await write("AGENTS.md", proposal.principle)
  for (const source of [policy.replace("**/*.ts", "checkout.ts"), policy]) {
    await write(draft + "/policy.md", source)
    const result = await run(review, decision)
    if (result.status !== (source === policy ? 0 : 1)) throw new Error("Unexpected promotion result")
    if ((await candidate("pricing")).status !== (source === policy ? "promoted" : "pending"))
      throw new Error("Unexpected candidate state")
  }
  await run(cli)
  await write(
    "src/routes/new.ts",
    "export function offer(x) { const discount = x.vip ? 10 : 0; return Response.json({discount}) }"
  )
  const stop = await run(["bun", scripts + "/stop.js"], { hook_event_name: "Stop" })
  if (JSON.parse(stop.stdout).decision !== "block") throw new Error("Uncaught violation")
  await run(cli)
  await write(dev.cases[0].path, "export function delivery(order) { return Response.json({ fee: pricing.fee(order) }) }")
  await write("src/pricing.ts", "export const pricing = { fee(order) { return order.express ? 15 : 5 } }")
  const original = await snapshot()
  await write(draft + "/policy.md", policy.replace("**/*.ts", "checkout.ts"))
  const failure = await run(review, { name: "pricing", correction: "Require fee delegation" })
  if (!failure.status || !failure.stdout.includes("delivery.ts:2  violation  violation  missed"))
    throw new Error("Missing fee was not reported")
  const failedHistory = await file(failure.stdout.trim().split("\n").at(-1)!).text()
  if (
    !failedHistory.includes("Failed draft. Active policies retained: pricing") ||
    !failedHistory.includes("missed (failed)")
  )
    throw new Error("Missing failure history")
  const retained = await snapshot()
  for (const path of [dev.path, dev.cases[0].path, "src/pricing.ts", root + "/rules/pricing.md", root + "/examples/pricing.json"]) {
    if (original.get(path) !== retained.get(path)) throw new Error("Failed review changed " + path)
  }
  await write(root + "/rules/fees.md", policy)
  await write(root + "/examples/fees.json", fresh)
  const discovery = await start()
  if (!JSON.parse(discovery.stdout).hookSpecificOutput.additionalContext.includes("consolidated"))
    throw new Error("No automatic review")
  const newPair = {
    path: "src/routes/priority.ts",
    before: { line: 1, source: "export function priority(x) { return Response.json({ fee: x.rush ? 19 : 5 }) }" },
    after: { line: 1, source: "export function priority(x) { return Response.json({ fee: pricing.priority(x) }) }" }
  }
  await write(draft + "/final.json", newPair)
  const missed = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => Response.json({ answers: { i0: { noul: 0.01 } } })
  })
  try {
    for (const mode of ["missing", "wrong", "combined"]) {
      await write(draft + "/policy.md", mode === "missing" ? policy.replace("**/*.ts", "freight.ts") : policy)
      const old = await snapshot()
      const outcome = await run(
        review,
        { name: "pricing", merge: ["fees"], correction: "Combine fees and discounts" },
        mode === "wrong"
          ? { ...process.env, LINT_ANYTHING_ENDPOINT: missed.url.href, LINT_ANYTHING_MODEL: "miss" }
          : process.env
      )
      const active = await file(root + "/rules/fees.md").exists()
      console.log(mode, "fees still active", active)
      if (mode === "combined" ? active || outcome.status : !active || outcome.status !== 1)
        throw new Error("Unexpected consolidation")
      if (mode !== "combined") {
        const end = await snapshot()
        for (const [path, hash] of old) {
          if (path.match(/^(.lint-anything\/(rules|examples)|src)\//) && end.get(path) !== hash)
            throw new Error("Changed " + path)
        }
      }
    }
  } finally {
    missed.stop(true)
  }
  const pending = { ...proposal, id: "reuse", session: "aaaaaaaaaaaaaaaa" }
  await run(record, pending)
  await run(record, { ...pending, session: "bbbbbbbbbbbbbbbb", conflict: true, scope: "Except for carrier quotes" })
  const conflict = await candidate("reuse")
  if (conflict.status !== "conflicted" || conflict.sessions.length !== 1) throw new Error("Conflict counted as support")
  const closed = root + "/candidates/currency.md"
  const path = root + "/candidates/dates.md"
  for (const id of ["currency", "dates"]) {
    await run(record, { ...pending, id, principle: "Format " + id + " consistently", example: "receipt.ts" })
    const c = await candidate(id)
    if (c.status !== "pending" || c.lastSupported >= c.expires) throw new Error("Missing expiry window")
  }
  await write(closed, (await file(closed).text()).replace("status: pending", "status: dismissed"))
  const elapsed = (await file(path).text())
    .replace(/lastSupported: .*/, 'lastSupported: "2000-01-01"')
    .replace(/expires: .*/, 'expires: "2000-01-31"')
  await write(path, elapsed)
  const active = await snapshot()
  const lint = await run(cli)
  if (
    (await start()).stdout ||
    (await candidate("dates")).status !== "expired" ||
    (await candidate("currency")).status !== "dismissed"
  )
    throw new Error("Closed proposals reopened")
  const reopened = await snapshot()
  for (const [path, hash] of reopened) {
    if (path.startsWith(root + "/rules/") && active.get(path) !== hash) throw new Error("Unexpected rule " + path)
  }
  // A conflict is still open. Closed records and evidence must stay out of the prompt.
  let sent = ""
  const inspect = Bun.serve({
    hostname: "127.0.0.1", port: 0,
    async fetch(request) {
      const { state, questions } = await request.json() as { state: string; questions: Record<string, unknown> }
      if (state.includes("Latest human message:")) sent = state
      const answers = Object.fromEntries(Object.entries(questions).map(([id, q]) =>
        [id, { noul: JSON.stringify(q).includes("proposal reuse") ? 0.98 : 0.01 }]
      ))
      return Response.json({ answers })
    }
  })
  try {
    const output = await run(["sh", "-c", commands.codex!], { ...event, event_id: "next" }, {
      ...process.env, LINT_ANYTHING_MODEL: "clef", LINT_ANYTHING_ENDPOINT: inspect.url.href
    })
    if (!sent.includes('Pending proposals: ' + JSON.stringify({ reuse: proposal.principle })) ||
        sent.includes(pending.session) || sent.includes(proposal.rationale) ||
        !output.stdout.includes("conflicting requirement") || !output.stdout.includes("candidate reuse"))
      throw new Error("Candidate matching or evidence isolation failed")
  } finally {
    inspect.stop(true)
  }
  if (JSON.stringify(lint) !== JSON.stringify(await run(cli))) throw new Error("Stale proposals changed lint")
  console.log("Packaged workflow verified")
} finally {
  await rm(cwd, { recursive: true, force: true })
}
