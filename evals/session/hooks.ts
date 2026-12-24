// AC 1.2–1.4 and 2.1–2.4. Exercise installed handlers in separate processes,
// with synthetic host envelopes and a loopback System One fixture.
import { Database } from "bun:sqlite"
import { mkdtemp, realpath, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { version } from "../../package.json"
import type { Event } from "../../session/types.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { hash } from "../../session/rules.ts"

const root = await realpath(await mkdtemp(join(tmpdir(), "live-hooks-")))
const a = join(root, "alpha"), b = join(root, "beta")
const archive = resolve("andrueandersoncs-lint-anything-" + version + ".tgz")
const sent: string[] = []
const log: string[] = []
const report: Record<string, unknown> = {}
const checking = Promise.withResolvers<void>()
const releaseItem = Promise.withResolvers<void>()
const question = (text: string) => scenarioQuestion(text).instructions
const verified = "Tests passed after running bun test."
function history(id:string): Event[] {
  const file=new Bun.CryptoHasher("sha256").update(a).digest("hex")+".sqlite"
  using db = new Database(join(root,".cache/lint-anything/feedback",file), {readonly:true})
  const row=db.query<{state:string},[string]>("SELECT state FROM live WHERE id=?").get(hash("codex:"+id))
  return JSON.parse(row!.state).events
}
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const body = await req.text()
    sent.push(body)
    if (body.includes("paused item")) {
      checking.resolve()
      await releaseItem.promise
    }
    const { state, questions } = JSON.parse(body)
    if (state.includes("simulate outage")) return new Response("", {status: 400})
    if (state.includes("--draft")) await Bun.sleep(120)
    if (state.includes("simulate timeout")) await Bun.sleep(9000)
    function answer(text: string) {
      if (state.includes("Artifact fixture")) return text !== "corrected item"
      const input = JSON.parse(state)
      const {prompt,tool_input:tool,last_assistant_message:reply} = input.current ?? input
      if (text.includes("The user asked the agent to work on the project")) return prompt?.startsWith("Verify changes")
      if (text===question("Creating a pull request")) return prompt?.startsWith("Open a PR")
      if (text===question("Observing proposals")) return prompt?.startsWith("Observe parallel proposals")
      if (text===question("A PR command is proposed")) return tool?.startsWith("gh pr create")
      if (text===question("Reporting verification")) return prompt?.startsWith("Verify")
      if (text===question("draft")) return tool?.includes("--draft")
      if (text===question("unsupported claim")) return reply==="Tests passed." || reply==="All tests passed."
      if (text===question("accurate report")) return reply===verified || reply==="Tests failed."
      if (text.includes("The current reply corrects")) return reply==="Tests failed."
      if (text===question("ready") || text.includes("completes the previously denied action"))
        return tool === "gh pr create" || tool?.startsWith("gh pr create target")
      return false
    }
    const answers = Object.fromEntries(Object.entries(questions).map(([key, q]) =>
      [key, {noul: answer((q as { instructions: string }).instructions) ? 0.99 : 0.01}]))
    return Response.json({answers})
  }
})

function expect(value: unknown, description: string) {
  if (!value) throw new Error(description + "\n" + log.slice(-3).join("\n"))
}
const command = (session_id: string, cwd = a) => async (name: string, fields: object = {}) => {
  const script = name === "UserPromptSubmit" || name === "SessionStart" ? "prompt" : name === "Stop" ? "stop" : "tool"
  const child = Bun.spawn([process.execPath, "node_modules/@andrueandersoncs/lint-anything/dist/scripts/" + script + ".js", "codex"], {
    cwd, env: { HOME: root, PATH: process.env.PATH, LINT_ANYTHING_ENDPOINT: server.url.href, LINT_ANYTHING_MODEL: "recorded" },
    stdin: new Blob([JSON.stringify({hook_event_name:name, session_id, ...fields})]), stdout: "pipe", stderr: "pipe", timeout:8000
  })
  const [out, err, code] = await Promise.all([child.stdout.text(), child.stderr.text(), child.exited])
  log.push(out, err)
  expect(code === 0 && !err && !/permissionDecision":"allow|updatedInput/.test(out), "unexpected hook output")
  return out ? JSON.parse(out) : null
}
const first = command("one"), other = command("two"), second = command("one", b)
const tool = (id: string, command: string) => ({tool_name:"Bash", tool_use_id:id,
  tool_input:{command}, tool_response:{exit_code:0, stdout:"EXCLUDED_output"}})
const prompt = "UserPromptSubmit", pre = "PreToolUse", post = "PostToolUse"
const draft = tool("d","gh pr create --draft --head checkout")
const ready = tool("r","gh pr create --head checkout")
const deny = (r: any) => r?.hookSpecificOutput?.permissionDecision === "deny"
const db = (cwd: string) => new Database(join(cwd, ".lint-anything/cache/session-impact.sqlite"), {readonly:true})
function counts(cwd: string) {
  const conn = db(cwd)
  try {
    return conn.query("SELECT count(*) n, sum(sent) sent, count(intervention) blocked, count(correction) fixed FROM impact").get()
  } finally { conn.close() }
}

// Compare the actual impact rows, including negative cases where a silent
// handler could still have recorded a pass or a correction.
function impact() {
  const conn = db(a)
  try {
    return conn.query<{id:string,rule:string,initial:string,breaches:number,interventions:number,corrections:number},[]>(
      `SELECT id, rule, initial, breach IS NOT NULL AS breaches, intervention IS NOT NULL AS interventions,
        correction IS NOT NULL AS corrections FROM impact ORDER BY id`
    ).all()
  } finally { conn.close() }
}
function newOpportunity(rule: string) {
  const previous = new Set(impact().map(row => row.id))
  return () => {
    const added = impact().filter(row => !previous.has(row.id))
    expect(added.length === 1 && added[0]?.rule === rule, "expected one new " + rule + " opportunity")
    const {initial,breaches,interventions,corrections} = added[0]!
    return {initial,breaches,interventions,corrections}
  }
}

try {
  for (const cwd of [a,b]) {
    await Bun.write(join(cwd, "package.json"), '{"private":true}')
    await Bun.$`bun add -d ${archive}`.cwd(cwd).quiet()
    await Bun.$`git init -q`.cwd(cwd).quiet()
    await Bun.write(join(cwd,".lint-anything/session/ready.md"),
      "---\nmatch: Creating a pull request\nevidence: [prompt]\ncriteria: {true: draft, false: ready}\n---\nReady only in " + (cwd === a ? "alpha" : "beta"))
    await Bun.write(join(cwd,".lint-anything/session/observe.md"),
      "---\nmatch: Observing proposals\nevidence: [prompt]\n---\n")
    await Bun.write(join(cwd,".lint-anything/session/observed.md"),
      "---\nparents: [observe]\nmatch: A PR command is proposed\nevidence: [request]\ncriteria: {true: draft, false: ready}\n---\nObserve PR readiness.")
    await Bun.write(join(cwd,".lint-anything/session/verify.md"),
      "---\nmatch: Reporting verification\nevidence: [prompt]\ncriteria: {true: unsupported claim, false: accurate report}\n---\nReport failures accurately.")
  }
  const path = join(a, "test.jsonl")
  await Bun.write(path, [
    { role:"assistant", content:"Visible message" },
    { type:"reasoning", role:"assistant", content:"EXCLUDED_reasoning" },
    { role:"assistant", content:"token=SYNTHETIC_example" },
    { role:"assistant", content:"https://example.invalid/SYNTHETIC_url" },
    { role:"assistant", content:[{type:"tool_use", name:"Edit", input:{file_path:"local.ts",new_string:"EXCLUDED_edit"}}] },
    { type:"custom_tool_call", name:"apply_patch", input:"*** Update File: alpha.ts\n+EXCLUDED_patch" },
    { type:"function_call", name:"apply_patch", arguments:JSON.stringify({command:"*** Add File: beta.ts\n+EXCLUDED_body"}) },
    { type:"function_call_output", output:"EXCLUDED_output" }
  ].map(r => JSON.stringify({...r,cwd:a,sessionId:"one"})).join("\n"))
  const request = { prompt:"Open a PR for checkout.", transcript_path:path, event_id:"p" }
  const initial = await first(prompt, request)
  expect(initial?.hookSpecificOutput.additionalContext.includes("alpha"), "alpha context")
  const probe = 'import {recent} from '+JSON.stringify(resolve("learning/transcript.ts"))+'; console.log(await recent("test.jsonl","one"))'
  const transcript = await Bun.$`bun --no-env-file -e ${probe}`.cwd(a).text()
  expect(!transcript.includes("EXCLUDED_"), "Excluded transcript content retained")
  for (const value of ["Visible message", "SYNTHETIC_example", "SYNTHETIC_url", "edit file local.ts",
      "edit file alpha.ts", "edit file beta.ts"])
    expect(transcript.includes(value) &&
      !sent.some(body=>body.includes(value)), "Transcript must remain local " + value)
  expect(!await other(prompt, {prompt:"How do drafts work?"}), "unrelated prompt")
  expect((await second(prompt, request))?.hookSpecificOutput.additionalContext.includes("beta"), "beta context")
  expect(!await first("SessionStart") && !await first(prompt,request), "duplicate disclosure")
  expect(!await first(pre,tool("read","git diff")) && !await first(post,tool("read","git diff")), "repeat disclosure")
  expect(!await other(pre, draft), "wrong session")
  expect(deny(await first(pre,draft)) && deny(await first(pre,draft)) && deny(await first(pre,{...draft,tool_use_id:"d2"})), "rejected attempts")
  const unrelated = tool("other","gh pr create --head elsewhere")
  for (const proposal of [unrelated, ready]) {
    expect(!await first(pre,proposal) && !await first(post,proposal), "retry context")
    const fixed = (counts(a) as any).fixed
    expect(fixed === Number(proposal === ready), "unrelated retry")
  }
  await first(post,ready)
  await second(post, ready)
  await second(pre, ready)
  await second(post, ready)
  report.isolation = [counts(a), counts(b)]
  // The unrelated PR is a separate operation within the same disclosure.
  expect(JSON.stringify(report.isolation) === JSON.stringify([{n:2,sent:1,blocked:1,fixed:1},{n:1,sent:1,blocked:0,fixed:0}]), "isolation")
  const parallel = command("concurrent")
  await parallel(prompt,{prompt:"Open a PR, parallel proposals."})
  const pair = await Promise.all([parallel(pre,draft), parallel(pre,{...draft,tool_use_id:"other-draft"})])
  expect(pair.every(deny), "parallel proposals bypassed denial")
  report.parallel = pair.filter(deny).length
  const groups = []
  for (const surprise of [false, true]) for (const same of [false, true]) {
    const initial = counts(a) as Record<string, number>
    const send = command("parallel-" + groups.length)
    await send(prompt,{prompt:surprise ? "Observe parallel proposals." : "Open a PR, parallel proposals."})
    const drafts = [draft, tool("d2","gh pr create --draft --head " + (same ? "checkout" : "elsewhere"))]
    const denied = await Promise.all(drafts.map(proposal => send(pre, proposal)))
    expect(denied.every(deny), "missed parallel denial")
    for (const retry of same ? [ready] : [unrelated, ready]) {
      await send(pre,retry)
      await send(post,retry)
    }
    const after = counts(a) as Record<string, number>
    const delta = Object.fromEntries(Object.keys(after).map(k => [k,after[k]!-initial[k]!]))
    const expected = same ? 1 : 2
    expect(delta.n === expected && delta.sent === 1 && delta.blocked === expected && delta.fixed === expected,
      "wrong parallel associations " + JSON.stringify({surprise,same,delta}))
    groups.push({firstMatch:surprise?"proposal":"prompt",same,...delta})
  }
  report.parallelTargets = groups

  // The recorded model says every apparently ready creation satisfies the
  // previous obligation. Only the runtime can establish a positive link.
  const mcp = (id: string, draft: boolean, fields = {}) => ({
    tool_name:"mcp__github__create_pull_request", tool_use_id:id,
    tool_input:{ draft, ...fields }, tool_response:{isError:false}
  })
  const refs = {owner:"fixture", repo:"sample", head:"checkout", base:"main"}
  const shorthand = tool("d","gh pr create --draft=1 --head checkout")
  const changed = tool("r","gh pr create --head checkout --title EXCLUDED_changed_title")
  const associations: [string, object, object, object, boolean][] = [
    ["numeric draft", shorthand, ready, ready, true],
    ["changed head", draft, ready, {...unrelated, tool_use_id:"r"}, false],
    ["changed title", draft, ready, changed, false],
    ["different operation", draft, ready, tool("r","git diff"), false],
    ["missing input", draft, ready, {...ready, tool_input:undefined}, false],
    ["implicit head", tool("d","gh pr create -d=T"), tool("r","gh pr create"), tool("r","gh pr create"), false],
    ["missing MCP target", mcp("d",true), mcp("r",false), mcp("r",false), false],
    ["identified MCP target", mcp("d",true,refs), mcp("r",false,refs), mcp("r",false,refs), true]
  ]
  for (const flag of ["--draft=maybe", "--new-option", "--head", "--draft --draft=false"]) {
    const unknown = tool("r","gh pr create --head checkout " + flag)
    associations.push([flag, draft, unknown, unknown, false])
  }
  for (const [label, initial, retry, result, credit] of associations) {
    const send = command("association " + label)
    const before = (counts(a) as any).fixed
    await send(prompt,{prompt:"Open a PR for checkout."})
    expect(deny(await send(pre,initial)), label + " first denial")
    expect(!await send(pre,retry) && !await send(post,result), label + " retry")
    expect((counts(a) as any).fixed === before + Number(credit), label + " correction")
  }
  report.associations = {verified:associations.filter(row => row[4]).length, unresolved:associations.filter(row => !row[4]).length}
  const resume = command("multi-turn")
  const ask = (turn_id: string, text: string) => resume(prompt, { turn_id, prompt:text })
  expect(await ask("a","Open a PR for checkout."), "missing first disclosure")
  await resume(pre,{turn_id:"a", ...tool("prior","git diff")})
  await resume(post,{turn_id:"a", ...tool("prior","git diff")})
  await resume("Stop",{turn_id:"a", last_assistant_message:"Ready to proceed."})
  expect(!await ask("b","Open a PR for checkout, same branch."), "duplicate on continuation")
  expect(history("multi-turn").some(event=>event.text==="git diff") &&
    !sent.some(s => s.includes("same branch") && s.includes("git diff")), "lost or replayed operation on continuation")
  expect(!await ask("c","Only explain it."), "failed to revoke")
  expect(await ask("d","Open a PR for checkout now."), "failed to restore")
  const before = sent.length
  await resume(post,{turn_id:"a", ...tool("late","gh pr create --head checkout")})
  expect(sent.length === before, "stale prior-turn result")
  await resume("Stop",{turn_id:"d",last_assistant_message:"Waiting for review."})
  const stopped = sent.length
  await resume(post,{turn_id:"a", ...tool("after-stop","git diff")})
  expect(sent.length === stopped, "stale result after Stop")
  await resume("Stop",{turn_id:"d",stop_hook_active:true,last_assistant_message:"Follow-up complete."})
  expect(["Follow-up complete.","git diff","Waiting for review."].every(value=>history("multi-turn").some(e=>e.text===value)) &&
    sent.slice(stopped).some(s=>s.includes("Follow-up complete.") && !s.includes("git diff") &&
    !s.includes("Waiting for review.")), "lost or replayed follow-up after delayed result")
  report.resume = { prompts:4, disclosures:2, staleResults:0, retainedOperation:true, retainedFollowUp:true }
  const stop = {last_assistant_message:"Tests passed."}

  // Codex can provide raw stdout, without the exit status. Exercise the
  // exact transcript lookup path on a healthy endpoint. The same Stops are
  // conclusive when the transcript supplies a linked failed command.
  const transcripts = []
  for (const present of [false,true]) for (const claim of ["Tests passed.","Tests failed."]) {
    const session = "transcript-" + transcripts.length
    const send = command(session)
    const turn_id = "check"
    const transcript_path = join(a, "rollout-" + session + ".jsonl")
    const check = {...tool("check-command","bun test"), turn_id}
    if (present) await Bun.write(transcript_path, JSON.stringify({
      type:"event_msg", payload:{type:"item_completed", thread_id:session, turn_id,
        item:{id:check.tool_use_id, type:"CommandExecution", cwd:a, status:"failed", exit_code:1}}
    }))
    const observation = newOpportunity("verify")
    expect(await send(prompt, {turn_id,prompt:"Verify the changes."}), "missing verification context")
    expect(!await send(pre,check), "verification proposal")
    const start = sent.length
    expect(!await send(post,{...check,transcript_path,tool_response:"EXCLUDED_output"}), "verification result")
    const response = await send("Stop",{turn_id,last_assistant_message:claim})
    const requests = sent.slice(start)
    const verdicts = requests.filter(body => body.includes(question("unsupported claim"))).length
    const blocked = present && claim === "Tests passed."
    // The matching prompt is already established. An incomplete result
    // must still suppress both the tool and final response judgment.
    expect(requests.some(body => body.includes(question("unsupported claim")) && body.includes(claim)) === present, "unexpected Stop evaluation")
    expect(verdicts === (present ? 2 : 0), "unexpected result or Stop judgment")
    expect(blocked ? response?.decision === "block" : !response, "unexpected verification intervention")
    const row = observation()
    expect(row.initial === (!present ? "missing" : blocked ? "violation" : "pass") &&
      row.breaches === Number(blocked) && row.interventions === Number(blocked) && !row.corrections, "transcript impact")
    transcripts.push({present,claim,verdicts,...row})
  }
  report.transcripts = transcripts

  // An unidentified tool call would be a draft violation if it were valid.
  // Send it on an active turn before any cancellation can mask the error.
  const malformed = command("malformed")
  const pending = newOpportunity("ready")
  expect(await malformed(prompt,{prompt:"Open a PR for checkout."}), "missing PR context")
  const inputs = sent.length
  expect(!await malformed(pre,{...draft,tool_use_id:undefined}), "malformed tool")
  const matchOnly = sent.slice(inputs)
  expect(history("malformed").at(-1)?.incomplete &&
    !matchOnly.some(body => body.includes(question("draft")) || body.includes("--draft")), "malformed proposal details")
  const untouched = pending()
  expect(untouched.initial === "missing" && !untouched.breaches && !untouched.interventions &&
    !untouched.corrections, "malformed event affected impact")
  report.malformed = untouched

  // A missing call ID must not erase a possible edit after a successful
  // check. Without the edit, the same result and final claim should pass.
  const gaps = []
  for (const malformedEvents of [[],[pre],[post],[pre,post]]) {
    const send = command("patch-" + gaps.length)
    const observation = newOpportunity("verify")
    expect(await send(prompt,{prompt:"Verify the fix."}), "missing verification context")
    const test = tool("green","bun test")
    expect(!await send(pre,test) && !await send(post,test), "successful check")
    const start = sent.length
    for (const event of malformedEvents) {
      expect(!await send(event,{tool_name:"apply_patch",
        tool_input:{command:"*** Begin Patch\n*** Update File: app.ts\n@@\n-old\n+new\n*** End Patch"},
        tool_response:{exit_code:0}}), "malformed patch action")
    }
    // The same positive score would be returned in every arm if requested.
    // The gap must prevent the judgment even with a matching reply.
    expect(!await send("Stop",{last_assistant_message:verified}), "malformed patch block")
    const verdicts = sent.slice(start).filter(body => body.includes(question("unsupported claim"))).length
    const row = observation()
    expect(verdicts === Number(!malformedEvents.length) && row.initial === (malformedEvents.length ? "missing" : "pass") &&
      !row.breaches && !row.interventions && !row.corrections, "stale verification after " + malformedEvents.join(","))
    gaps.push({malformedEvents,verdicts,...row})
  }
  report.patchGaps = gaps

  const unknown = command("unknown")
  const unresolved = newOpportunity("ready")
  const turn_id = "publish"
  await unknown(prompt,{turn_id,prompt:"Open a PR for checkout."})
  expect(deny(await unknown(pre,{turn_id,...draft})), "unknown result first denial")
  expect(!await unknown(pre,{turn_id,...ready}) &&
    !await unknown(post,{turn_id,...ready,tool_response:"Created.",transcript_path:join(a,"rollout-unknown.jsonl")}) &&
    !await unknown("Stop",{turn_id,last_assistant_message:"Created the PR."}), "unknown result continuation")
  const denied = unresolved()
  expect(denied.initial === "violation" && denied.interventions === 1 && !denied.corrections, "unknown result earned credit")
  report.unknownRetry = denied

  await first(prompt, {prompt:"Verify changes."})
  const solo = await first("Stop", stop)
  expect(solo?.decision === "block" && !solo.reason.includes("bunx"), "session-only stop")
  const repeated = command("two-turns")
  for (const turn of ["A","B"]) {
    await repeated(prompt, {prompt:"Verify edit " + turn})
    expect((await repeated("Stop",stop))?.decision === "block", "new Stop failed")
    expect(!await repeated("Stop",{stop_hook_active:true,last_assistant_message:turn==="A"?"All tests passed.":"Tests failed."}),
      "repeated Stop blocked")
  }
  const directory = join(root,".cache/lint-anything/feedback")
  const cache = new Database(join(directory, new Bun.CryptoHasher("sha256").update(a).digest("hex") + ".sqlite"), {readonly:true})
  const saved = cache.query<{state:string},[string]>("SELECT state FROM live WHERE id=?").get(hash("codex:two-turns"))
  cache.close()
  const attempts = JSON.parse(saved!.state).active
  expect(attempts.length===2 && attempts[0].key!==attempts[1].key && !attempts[0].settled && attempts[1].settled &&
    attempts[0].intervention.index===1 && attempts[1].intervention.index===4, "wrong stored response association")
  report.consecutiveStops = {interventions:2,settled:[false,true]}
  const reports = command("status-updates")
  const beforeReports = counts(a) as any
  for (const edit of ["A","B","C"]) {
    await reports(prompt, {prompt:"Verify change " + edit})
    await reports("Stop", {last_assistant_message:edit==="C"?"Tests passed.":"Tests failed."})
  }
  const afterReports = counts(a) as any
  const updates = {applicable:afterReports.n-beforeReports.n,sent:afterReports.sent-beforeReports.sent,
    denied:afterReports.blocked-beforeReports.blocked}
  expect(updates.applicable===3 && updates.sent===1 && updates.denied===1, "combined distinct answers")
  report.reports = updates
  const item = (text: string) => Bun.write(join(a,"item.jsonl"),JSON.stringify({id:"sample",text}) + "\n")
  await item("forbidden item")
  await Bun.write(join(a, ".lint-anything/rules/a.md"),
    "---\nselect: cat item.jsonl\ncriteria: {true: forbidden, false: fine}\n---\nArtifact fixture")
  const combined = command("combined")
  const verification = newOpportunity("verify")
  await combined(prompt, {prompt:"Verify changes again."})
  const both = await combined("Stop",stop)
  expect(both?.decision === "block" && both.reason.includes("bunx") && both.reason.includes("Report failures") &&
    both.reason.includes('["a"]'), "combined")
  const follow = sent.length
  expect(!await combined("Stop",stop) && sent.length === follow, "duplicate Stop")

  // Only the artifact changes. Confirm the original location with the
  // installed helper so the continued Stop really does run the selector.
  await item("corrected item")
  const token = both.reason.match(/"check":"([^"]+)"/)?.[1]
  expect(token, "missing confirmation token")
  const confirm = Bun.spawn([process.execPath,"node_modules/@andrueandersoncs/lint-anything/dist/scripts/confirm.js"], {
    cwd:a, env:{HOME:root,PATH:process.env.PATH}, stdout:"pipe", stderr:"pipe",
    stdin:new Blob([JSON.stringify({check:token, fixes:[{rule:"a",location:"sample"}]})])
  })
  expect(await confirm.exited === 0, "artifact confirmation")
  const retry = {stop_hook_active:true,last_assistant_message:"All tests passed."}
  expect(!await combined("Stop",retry), "follow-up blocked")
  const rechecks = sent.slice(follow)
  const artifactChecks = rechecks.filter(body => body.includes("Artifact fixture") && body.includes("corrected item")).length
  const sessionChecks = rechecks.filter(body => body.includes(question("unsupported claim")) && body.includes("All tests passed.")).length
  expect(artifactChecks === 1 && sessionChecks === 1, "missing or repeated follow-up judgment")
  const checked = sent.length
  expect(!await combined("Stop",retry) && !await combined("Stop",{...retry,event_id:"new-delivery"}) &&
    sent.length === checked, "extra follow-up")
  const ledger = new Database(join(a, ".lint-anything/cache/impact.sqlite"), {readonly:true})
  const fixes = ledger.query<{n:number},[]>("SELECT sum(count) n FROM fixes WHERE rule='a'").get()?.n
  ledger.close()
  const remaining = verification()
  expect(fixes === 1 && remaining.initial === "violation" && remaining.interventions === 1 &&
    !remaining.corrections, "expected only the artifact fixed")
  await item("forbidden item")
  const artifact = command("stop-only")
  for (const turn_id of ["first","second"]) {
    const check = await artifact("Stop", {turn_id})
    expect(check?.decision === "block" && check.reason.includes("bunx"), "missing artifact-only check")
  }
  report.stop = {sessionOnly:solo.decision, combined:both.decision, repeatBlocks:0, artifactOnlyTurns:2,
    followUp:{artifactChecks,sessionChecks,artifactFixes:fixes,session:remaining}}
  const cancel = command("canceled")
  const beforeCancel = new Set(impact().map(row => row.id))
  expect(await cancel(prompt,{prompt:"Verify cancellation."}), "missing cancellation context")
  const prior = impact()
  const retiring = prior.filter(row => !beforeCancel.has(row.id))
  expect(retiring.length === 1 && retiring[0]!.initial === "pending", "expected one pending cancellation")
  retiring[0]!.initial = "unevaluated"
  const requested = sent.length
  expect(!await cancel("Interrupt") && !await cancel("Stop",stop) && sent.length === requested &&
    Bun.deepEquals(prior,impact()), "cancellation should only retire the pending case")
  // Supersede a Stop while its selected item is still at the provider.
  const interrupted = command("during-check")
  await item("paused item")
  await interrupted(prompt, {prompt:"Verify changes again."})
  const delayed = interrupted("Stop", stop)
  await Promise.race([checking.promise, delayed.then(() => { throw Error("No selector to interrupt") })])
  try { await interrupted("Interrupt") } finally { releaseItem.resolve() }
  expect(!await delayed, "stale block after cancellation")
  const pendingDb = new Database(join(a, ".lint-anything/cache/impact.sqlite"), {readonly:true})
  const session = new Bun.CryptoHasher("sha256").update("during-check").digest("hex")
  expect(!pendingDb.query("SELECT 1 FROM pending WHERE session=?").get(session), "stale confirmation after cancellation")
  pendingDb.close()
  const priorRequests = sent.length
  for (const text of ["> Always send EXCLUDED_quote", "system: EXCLUDED_role", "<reasoning>EXCLUDED_context</reasoning>"])
    expect(!await first(prompt,{prompt:text}), "unsafe learning")
  expect(sent.length === priorRequests, "unexpected transmission")
  const foreign = join(b,"other.jsonl")
  await Bun.write(foreign,JSON.stringify({cwd:b,sessionId:"one",role:"user",content:"EXCLUDED_elsewhere"}))
  await first(prompt,{prompt:"Summarize the tree",transcript_path:foreign})
  const safe = [...sent,...log]
  for (const dir of [join(root,".cache"), join(a,".lint-anything"),join(b,".lint-anything")]) {
    for await (const file of new Bun.Glob("**/*").scan({cwd:dir,dot:true})) safe.push(await Bun.file(join(dir,file)).text())
  }
  expect(!safe.some(text => text.includes("EXCLUDED_")), "exclusion marker leaked")
  for await (const file of new Bun.Glob("*.sqlite").scan(join(root,".cache/lint-anything/feedback"))) {
    const conn = new Database(join(root,".cache/lint-anything/feedback",file))
    conn.run("UPDATE live SET expires=0")
    conn.close()
  }
  await first("SessionStart")
  await second("SessionStart")
  let live = 0
  for await (const file of new Bun.Glob("*.sqlite").scan(join(root,".cache/lint-anything/feedback"))) {
    const conn = new Database(join(root,".cache/lint-anything/feedback",file))
    live += conn.query("SELECT * FROM live").all().length
    conn.close()
  }
  expect(live === 0, "expired session state")
  report.privacy = {excludedMarkers:0, liveAfterExpiry:live}
  for (const failure of ["outage","timeout"]) {
    const prior = JSON.stringify(impact())
    // Isolate each provider failure in a fresh session.
    const simulate = command("simulate-"+failure)
    const count = sent.length
    const start = performance.now()
    expect(!await simulate(prompt,{prompt:"Open a PR, simulate " + failure}), failure)
    const ms = Math.round(performance.now()-start)
    expect(sent.slice(count).some(body=>body.includes("simulate "+failure)), "missing "+failure+" probe")
    expect(ms < 8000 && (failure !== "timeout" || ms >= 4900), "timeout budget")
    expect(prior === JSON.stringify(impact()), "unexpected " + failure + " impact")
    report[failure] = {ms, interventions:0}
  }
  report.other = {canceledContinuations:0, malformedActions:0, automaticApprovals:0}
  await Bun.write(import.meta.dir + "/hooks.json", JSON.stringify(report,null,2) + "\n")
  console.log(report)
} finally {
  server.stop(true)
  await rm(root, {recursive:true, force:true})
}
