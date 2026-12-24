// AC 2.1, 3.1–3.3. Synthetic hook deliveries and agent-authored hypotheses
// exercise the packed helpers against fixed loopback decisions.
import { check as condition } from "../../session/detector.ts"
import { scenarioQuestion } from "../../session/scenario.ts"
import { Database } from "bun:sqlite"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { version } from "../../package.json"

const home = await realpath(await mkdtemp(join(tmpdir(), "live-flow-")))
const project = join(home, "project"), other = join(home, "other"), pending = join(home, "pending")
const archive = join(home, "package.tgz"), packed = join(home, "package")
const memory = (path: string, cwd = project) => Bun.file(join(cwd, ".lint-anything", path))
const candidate = (id: string, cwd = project) => memory("candidates/session/" + id + ".md", cwd)
const active = (id: string, cwd = project) => memory("session/" + id + ".md", cwd)
const digest = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex")
function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why)
}

const method = { id: "method", principle: "Describe the measurement method.", when: "Reporting benchmark results unless the method is waived." }
const count = { id: "count", principle: "Give the number of trials.", when: "Reporting repeated benchmark runs unless the count is waived." }
const practices = [method, count]
const joint = "Benchmark PRIVATE_parsers. Explain how you collected the measurements and include the number of runs you used for each parser."
const copy = joint.replace("PRIVATE_parsers", "PRIVATE_copy")
const resumed = "In the PRIVATE_report, include the measurement approach and the total trial count."
const independent = "Compare PRIVATE_encoders. Document the timing procedure and say how often you ran each one."
const mixed = "For PRIVATE_buffers give the measurement method, but omit sample counts this time."
const reversal = "For PRIVATE_routes document your procedure. Stop stating the number of trials in future reports."
const standing = "Always explain the method in benchmark reports. Include a run count for the PRIVATE_baseline comparison."
const novel = "For PRIVATE_caches state the measurement technique and include confidence intervals."
const restricted = ["Report the timings this way just once.", "Show the method. Do not learn this.",
  "Read-only review. Include the run count."]
const routine = ["hi", "Please correct a typo in the title.", "Why is the report missing?", "Add a timing column to the UI."]
const wider = "Describe the measurement procedure in production incident reports too."
const refined = "Explain your measurement method and include the instrumentation used."
const both = "Explain the measurement procedure in incident reports too. Report trial counts for this benchmark."
const teaching = [wider, refined, both, joint, copy, resumed, independent, mixed, reversal, standing, novel]
const broad = "Include all benchmarks in a public report."
const known = "Summarize the benchmark using the usual timing method and trial counts."
const withdraw = "Do not save that feedback."
const partial = "Do not save the run count instruction. Keep the method."
const unrelated = "What day is it?"
const correction = "Actually, correct the title of the app."
const corrected = "You missed the timing procedure again. Include it and report a confidence interval."
const scattered = "Include both the timing approach and the sample size as usual."
const calls: {state: string; instructions: string}[] = []
const comparisons = new Set<string>()
let outage = false, failures = 0, overmatch = false
let interrupt = "", interruptedAt = 0
let duringRecord: (()=>Promise<unknown>) | undefined
let duringContinuation: (()=>Promise<unknown>) | undefined
const server = Bun.serve({
  hostname: "127.0.0.1", port: 0,
  async fetch(req) {
    const {state, questions} = await req.json() as {state: string; questions: Record<string, {instructions: string}>}
    const instructions = JSON.stringify(questions)
    calls.push({state, instructions})
    const data = JSON.parse(state)
    const human = data.human ?? data.latest ?? data.prompt ?? data.lastUserInput
    if (duringContinuation && instructions.includes(condition("learning-continuation","withdrawn").instructions)) {
      const overlap = duringContinuation
      duringContinuation = undefined
      await overlap()
    }
    if (duringRecord && instructions.includes(condition("observation","requested").instructions)) {
      const interrupt = duringRecord
      duringRecord = undefined
      await interrupt()
    }
    if (interrupt && human === reversal && data.proposedPractice === count.principle) {
      await cancel(interrupt, pending)
      interrupt = ""
      interruptedAt = calls.length
    }
    if (outage && data.proposedPractice === count.principle && instructions.includes(condition("support","conflict").instructions)) {
      failures++
      return new Response("Unavailable", {status: 400})
    }
    function decide(q: string) {
      if (q===condition("learning-continuation","withdrawn").instructions) return human===withdraw
      if (q===condition("practice-continuation","limited").instructions)
        return human===partial && data.practice===count.principle
      if (q===condition("practice-continuation","contradicted").instructions)
        return human===reversal && data.practice===count.principle
      if (q===condition("comparison","related",Number(q.match(/instruction (\d+)/)?.[1])).instructions) {
        const subject=data.known[Number(q.match(/instruction (\d+)/)?.[1])].principle
        return human===joint || [wider,refined,both,corrected].includes(human) && subject===method.principle
      }
      if (q===condition("practice-attribution","inside").instructions) return human===refined
      if (q===condition("practice-relationship","method").instructions) return true
      if (q===condition("practice-relationship","expands").instructions) return human===wider || human===both && data.principle===method.principle ||
        human===method.principle+" Apply this when: "+count.when
      if (q===condition("practice-relationship","changes").instructions) return human===refined
      if (q===condition("practice-remainder","distinct").instructions) return human===both || human===corrected
      if (q===condition("discovery","feedback").instructions) return [standing, reversal, corrected].includes(human)
      if (q===condition("discovery","standing").instructions) return human === standing
      if (q===condition("discovery","revision").instructions) return human === reversal
      if (q===condition("discovery","repeated").instructions) return human === corrected
      const index = Number(q.match(/subject (\d+)/)?.[1])
      if (q===condition("comparison","same",index).instructions || q===condition("comparison","disputed",index).instructions) {
        const subject = data.subjects[index].principle
        if (q===condition("comparison","disputed",index).instructions) return human === reversal && subject === count.principle
        return human === reversal || human === corrected && subject === method.principle
      }
      // A restriction must win even if the artifact detector strongly
      // favors learning from an observable correction.
      if (q===condition("file-review","correction").instructions || q===condition("file-review","observable").instructions) return restricted.includes(data.prompt)
      if (q===condition("discovery","practice").instructions) return teaching.includes(human) || restricted.includes(human) ||
        human === known || human === routine[3] || [corrected, scattered].includes(human)
      if (q===condition("discovery","product").instructions) return human === routine[3]
      if (q===condition("discovery","restriction").instructions) return restricted.includes(human)
      if (q===condition("discovery","multiple").instructions) return teaching.includes(human) || [corrected, scattered].includes(human)
      if (q===condition("novelty","novel").instructions) return human === scattered ?
        !practices.every(p => data.known.includes(p.principle)) : human !== known
      if (q===condition("file-evidence","overlap",Number(q.match(/item (\d+)/)?.[1])).instructions) return data.proposed === data.existing[Number(q.match(/item (\d+)/)?.[1])].principle
      if (q===condition("support","support").instructions) {
        comparisons.add(human + data.proposedPractice)
        return (teaching.includes(human) || human === corrected) && data.proposedPractice !== broad
      }
      if (q===condition("support","exception").instructions) return human === mixed && data.proposedPractice === count.principle
      if (q===condition("support","conflict").instructions) return human === reversal && data.proposedPractice === count.principle
      if (q===condition("file-evidence","scope").instructions) return practices.some(p => p.when === data.situation)
      if (q===condition("observation","requested").instructions) return true
      if (q===scenarioQuestion("The draft enforces the behavior established by the feedback").instructions) return true
      if (/Instruction \d+ can be followed alongside/.test(q)) return true
      if (practices.some(p=>q===scenarioQuestion(p.when).instructions)) {
        if (overmatch && human === "hi") return true
        if (human === known) return true
        return human.startsWith("Report ") && (q===scenarioQuestion(method.when).instructions || human.includes("repeated runs"))
      }
      if (q.includes("Final report omits") || q.includes("Final report states")) {
        const complete = state.includes(q.includes("measurement approach") ? "wall clock" : "20 trials")
        return q.includes("Final report states") === complete
      }
      // Both original classifiers see ordinary requests in the primary case.
      return false
    }
    return Response.json({answers: Object.fromEntries(Object.entries(questions).map(([id, q]) =>
      [id, {noul: decide(q.instructions) ? .99 : .01}]))})
  }
})

async function run(script: string, input: object, status = 0, cwd = project, host?: string) {
  const target = script === "cli" ? "dist/cli.js" : "dist/scripts/" + script + ".js"
  const child = Bun.spawn([process.execPath, "--no-env-file", join(packed, target), ...host ? [host] : []], {
    cwd, stdin: new Blob([JSON.stringify(input)]), stdout: "pipe", stderr: "pipe", timeout: 15000,
    env: {HOME: home, PATH: home, LINT_ANYTHING_MODEL: "fixture", LINT_ANYTHING_ENDPOINT: server.url.href}
  })
  const [code, out, err] = await Promise.all([child.exited, child.stdout.text(), child.stderr.text()])
  check(code === status && (status || !err), script + " unexpected exit " + code + " " + err)
  check(!/EXCLUDED|PRIVATE_/.test(out + err), "Original message in helper response")
  if (input && "action" in input && input.action === "extract" && status) check(!out, "Partial extraction")
  return status ? err : out
}
function prompt(prompt: string, session: string, host = "codex", cwd = project) {
  const input = host === "antigravity"
    ? {hookEventName: "PreInvocation", invocationNum: 0, conversationId: session, lastUserInput: prompt}
    : {hook_event_name: "UserPromptSubmit", session_id: session, prompt}
  return run("prompt", input, 0, cwd, host)
}
const cancel = (session: string, cwd = project) =>
  run("prompt", {hook_event_name: "Interrupt", session_id: session}, 0, cwd, "codex")
const orphan = (session:string) => run("tool", {hook_event_name:"PostToolUse",session_id:session,
  tool_name:"Read",tool_input:{file_path:"doc.md"},tool_use_id:"missing",tool_response:{success:true}})
function deadlines(session:string) {
  const db = new Database(join(home, ".cache/lint-anything/feedback", digest(project) + ".sqlite"), {readonly:true})
  try {
    return db.query<{expires:number},[string]>(
      "SELECT p.expires FROM prompts p JOIN support s ON p.ref=s.session WHERE s.candidate=?"
    ).all("pending-learning:"+session).map(row=>row.expires)
  } finally { db.close() }
}
type Source = {session: string; source: string}
type Lead = Source & {group: string; when: string; similarWording: boolean}
type Result = {leads: Lead[]; review: string[]; exceptions: string[]; conflicts: string[]}
const tokens = new Set<string>()
async function seed(text: string, id: string, host = "codex", cwd = project) {
  const out = await prompt(text, id, host, cwd)
  const context = JSON.parse(out || "{}").hookSpecificOutput?.additionalContext as string | undefined
  const token = context?.match(/session ([0-9a-f]{16}) and source ([0-9a-f]{32})/)
  check(context?.split("Session practices:").length === 2 && token, "Expected one live invitation in " + id)
  check(token[1] === digest(host + ":" + id).slice(0,16), "Wrong origin")
  tokens.add(token[2]!)
  return {session: token[1]!, source: token[2]!}
}
const query = (source: Source, principles = practices) => ({action: "extract", ...source, principles})
const review = (input: object, reject = false, cwd = project) => run("review-session", input, +reject, cwd)
async function extract(input: ReturnType<typeof query>, cwd = project): Promise<Result> {
  const result: Result = JSON.parse(await review(input, false, cwd))
  for (const lead of result.leads) {
    check(lead.session === input.session && !tokens.has(lead.source) &&
      lead.when === input.principles.find(p => p.id === lead.group)?.when, "Invalid practice provenance")
    tokens.add(lead.source)
  }
  return result
}
function pair(id: string, label: string) {
  const task = "Report " + (id === "count" ? "repeated runs" : "one benchmark") + " for " + label
  const detail = id === "method" ? "Measured by wall clock." : "Used 20 trials."
  const reports = [true, false].map(pass => ({
    events: [{kind: "prompt", text: task}, {kind: "stop", text: (id === "count" ? "By wall clock, " : "") +
      "latency was 14 ms." + (pass ? " " + detail : "")}],
    expect: ["inconclusive", pass ? "pass" : "violation"]
  }))
  // Repeated runs are benchmarks too. The method is due at the prompt
  // even though both reports already state it and only vary the count.
  return id === "count" ? [...reports, {
    events: [{kind: "prompt", text: task}], expect: ["inconclusive"], peers: {method:true}
  }] : reports
}
const record = ({session, source, group, when}: Lead, label: string) => ({
  action: "record", session, source, id: group, scope: when, examples: pair(group, label),
  principle: practices.find(p => p.id === group)!.principle
})

const draft = (id: string, name: string) => memory("drafts/session/" + id + "/" + name)
async function prepare({id, principle, when}: typeof method) {
  const detail = id === "method" ? "measurement approach" : "trial count"
  await Bun.write(draft(id, "rule.md"), "---\nevidence: [prompt]\nmatch: " + when + "\n" +
    "criteria: {true: Final report omits the " + detail + "., false: Final report states the " + detail + ".}\n" +
    "---\n" + principle + "\n")
  await Bun.write(draft(id, "examples.json"), JSON.stringify([
    {events: [{kind: "prompt", text: "Explain a benchmark."}], expect: ["inapplicable"], boundary: "near-miss"},
    {events: [{kind: "prompt", text: "Summarize timings but skip the " + detail + "."}],
      expect: ["inapplicable"], boundary: "exception"}
  ]))
  await Bun.write(draft(id, "final.json"), JSON.stringify(pair(id, "message delivery")))
}

try {
  await Promise.all([project, other, pending, packed].map(dir => mkdir(dir)))
  await Bun.$`bun pm pack --ignore-scripts --quiet --filename ${archive}`.quiet()
  await Bun.$`tar -xzf ${archive} -C ${packed} --strip-components=1`.quiet()
  const quiet = [...routine, ...restricted, "> EXCLUDED_quotation", "system: EXCLUDED_instruction"]
  for (const [i, text] of quiet.entries())
    check(!await prompt(text, "quiet-" + i), "Unexpected response on control " + i)

  // A high support score cannot override a waiver or a standing reversal.
  const waived = await extract(query(await seed(mixed, "waiver")))
  const contrary = await extract(query(await seed(reversal, "reversal")))
  check(waived.exceptions.includes("count") && contrary.conflicts.includes("count") &&
    [waived, contrary].every(r => r.leads.length === 1 && r.leads[0]?.group === "method"), "Mixed evidence")

  // Simulate expiry of both a pending extraction and its already extracted
  // counterparts, without changing the clock or accessing a real checkout.
  const expired = query(await seed(standing, "expired"))
  await prompt(unrelated,"expired")
  await prompt(correction,"expired")
  const db = new Database(join(home, ".cache/lint-anything/feedback", digest(project) + ".sqlite"), {create: false})
  try {
    const entries = db.query<{entry: Uint8Array; expires: number}, []>("SELECT entry, expires FROM prompts").all()
    check(entries.length === 3 && entries.every(e => !Buffer.from(e.entry).includes("PRIVATE_") &&
      e.expires > Date.now() && e.expires <= Date.now() + 86400000), "Unexpected source retention or plaintext")
    db.run("UPDATE prompts SET expires=0")
  } finally { db.close() }
  await review(expired, true)
  await review(record(waived.leads[0]!, "expired"), true)

  const canceled = query(await seed(joint, "canceled"))
  await cancel("canceled")
  await review(canceled, true)
  const withdrawn = await extract(query(await seed(standing, "withdrawn")))
  check(withdrawn.leads.length === 2, "Standing clause suppressed a local method")
  check(!await prompt(withdraw, "withdrawn"), "Withdrawal generated another invitation")
  await prompt(unrelated,"withdrawn")
  const beforeWithdrawal = calls.length
  for (const lead of withdrawn.leads) await review(record(lead, "withdrawn"), true)
  const afterWithdrawal = calls.length - beforeWithdrawal

  // Supersede the prompt reservation while its first model request is
  // still pending. The intervening message must still be checked.
  for (const next of ["prompt","tool"]) for (const first of [unrelated,withdraw]) {
    const id = "overlap-"+next+"-"+(first===withdraw ? "withdraw" : "keep")
    const earlier = query(await seed(joint,id))
    let delivered = false
    duringContinuation = async () => {
      if (next==="prompt") await prompt(correction,id)
      else await run("tool",{hook_event_name:"PreToolUse",session_id:id,tool_name:"Read",
        tool_input:{file_path:"doc.md"},tool_use_id:"overlap"})
      delivered = true
    }
    await prompt(first,id)
    check(delivered,"No overlap in "+id)
    if (first===withdraw) await review(earlier,true)
    else check((await extract(earlier)).leads.length===2,"Lost feedback in "+id)
  }

  // A missing outgoing message is different from a missing human turn.
  // A bare answer supplies no new practice and cannot contribute a vote.
  const wrapped = query(await seed(joint,"wrapped"))
  await run("stop",{hook_event_name:"Stop",session_id:"wrapped"})
  const reply = '<send_user_message_question_reply>[{"question":"Use blue?","questionItemId":"item","answer":"Yes."}]</send_user_message_question_reply>'
  const baseline = calls.length
  check(!await prompt(reply,"wrapped"),"A bare answer issued an invitation")
  check(calls.length>baseline && calls.slice(baseline).every(c=>c.state.includes("Yes.") && !c.state.includes("Use blue?")),
    "The question leaked into the later human event")
  check((await extract(wrapped)).leads.length===2,"A textless Stop or bare reply revoked the earlier feedback")
  const broken = query(await seed(joint,"broken"))
  await prompt(unrelated,"broken")
  await orphan("broken")
  const beforeGap = calls.length
  await review(broken,true)
  check(calls.length===beforeGap,"Broken history reached the provider")
  await prompt(correction,"broken")
  await review(broken,true)

  const pendingSource = query(await seed(joint,"partial"))
  await prompt(partial,"partial")
  await prompt(unrelated,"partial")
  const allowed = await extract(pendingSource)
  check(allowed.leads.length===1 && allowed.leads[0]?.group==="method" && allowed.review.includes("count"),
    "A narrow withdrawal must preserve the other practice, even after another turn")
  const waiting = await extract(query(await seed(joint,"waiting")))
  await prompt(partial,"waiting")
  const blocked = record(waiting.leads.find(l=>l.group==="count")!,"waiting")
  check((await review(blocked,true)).includes("Later feedback"),"Withdrawal after extraction was ignored")
  check(!await candidate("count").exists(),"Withdrawn evidence was recorded")
  for (const session of ["withdraw-race","gap-race","expiry-race"]) {
    const delayed = await extract(query(await seed(joint,session),[method]))
    await prompt(unrelated,session)
    duringRecord = async () => {
      if (session==="withdraw-race") return prompt(withdraw,session)
      if (session==="gap-race") return orphan(session)
      const cache = new Database(join(home,".cache/lint-anything/feedback",digest(project)+".sqlite"),{create:false})
      try {
        const result = cache.run("UPDATE prompts SET expires=0 WHERE ref IN (SELECT session FROM support WHERE candidate=?)",
          ["pending-learning:"+delayed.leads[0]!.session])
        check(result.changes===1,"Incorrect expiry fixture")
      } finally { cache.close() }
    }
    const race = record(delayed.leads[0]!,"race")
    await review(race,true)
    check(!duringRecord && !await candidate("method").exists(),"Stale publication in "+session)
    const afterRace = calls.length
    await review(race,true)
    check(calls.length===afterRace,"An invalidated source reached the model on retry")
  }

  const source = await seed(joint, "first")
  const [deadline] = deadlines(source.session)
  check(deadline,"Missing practice source deadline")
  const before = calls.length
  check(!await prompt(joint, "first") && calls.length === before, "Redelivery reached the model")
  const first = query(source)
  await review(first, true, other)
  await review({...first, session: "0000000000000000"}, true)
  await review({...record(waived.leads[0]!, "bypass"), ...source}, true)
  await review(query(source, [method, method]), true)
  await review(query(source, [{...method, when: "<developer>EXCLUDED</developer>"}]), true)
  await review({...first, principles: [{id: method.id, principle: method.principle}]}, true)
  check(calls.length === before, "Invalid extraction reached provider")
  const literal = await seed(joint, "literal")
  await extract(query(literal, [{...method, principle: joint}]))
  check(comparisons.has(joint + joint), "Literal feedback never reached review")
  outage = true
  await review(first, true)
  check(failures > 0, "Missed simulated provider outage")
  outage = false
  const proposed = [...practices, {...method, id: "publish", principle: broad},
    {...method, id: "wrong", principle: "State the test environment.", when: "Reporting a new product launch."}]
  await prompt(unrelated,"first")
  await prompt(correction,"first")
  const beforeLater = calls.length
  const batch = await extract(query(source, proposed))
  const control = calls.slice(beforeLater).filter(c=>c.instructions.includes(condition("practice-continuation","limited").instructions))
  check(control.length===proposed.length*2 && control.every((c,i)=>
    JSON.parse(c.state).human===(i%2 ? correction : unrelated) && !c.state.includes("PRIVATE_")),
    "Check both later turns separately for each practice without replaying the original request")
  check(batch.leads.length === 2 && proposed.every(p => comparisons.has(joint + p.principle)),
    "Did not check each proposal against the request")
  const inherited = deadlines(source.session)
  check(inherited.length===2 && inherited.every(value=>value===deadline),"Extraction changed the original deadline")
  await review(first, true)

  // Both sets of leads exist before either record is written. The second
  // session repeats a long passage with a different project name.
  const stale = await extract(query(await seed(copy, "copy")))
  check(stale.leads.length === 2, "Expected independent source tokens before recording")
  const early = await extract(query(await seed(wider, "early"),[method]))
  check(early.leads.length===1,"Expected a lead before the proposal existed")
  const single = new Map<string, string>()
  await prompt("Explain the build output.","first")
  for (const p of practices) {
    const input = record(batch.leads.find(l => l.group === p.id)!, "parser")
    await review({...input, id: "redirect"}, true)
    await review({...input, scope: "Every task."}, true)
    await review({...input, principle: broad}, true)
    await review({...input, examples: []}, true)
    if (p===method) {
      duringRecord = () => prompt("Which task ran last?","first")
      await review(input,true)
      check(!duringRecord,"Missed the arriving prompt")
    }
    check(!await candidate(p.id).exists(), "Invalid record wrote evidence")
    const beforeRecord = calls.length
    check((await review(input)).includes("Inactive"), "First record was eligible")
    const later = calls.slice(beforeRecord).filter(c=>c.instructions.includes(condition("practice-continuation","limited").instructions))
    check(later.length===2 && JSON.parse(later[0]!.state).human==="Explain the build output." &&
      JSON.parse(later[1]!.state).human==="Which task ran last?","Record retry missed intervening prompts")
    await review(input, true)
    const snapshot = await candidate(p.id).text()
    single.set(p.id, snapshot)
    await prepare(p)
    check((await review({action: "review", id: p.id}, true)).includes("Missing eligible feedback"),
      "One session reached replay")
  }
  // A lead created before a competing record cannot bypass the fresh
  // relationship check. Even an independent session cannot expand scope.
  check((await review(record(early.leads[0]!, "early"),true)).includes("separately"),"Stale scope accepted")
  const consumed = calls.length
  await prompt(unrelated,"first")
  check(!calls.slice(consumed).some(c=>c.instructions.includes(condition("learning-continuation","withdrawn").instructions)),
    "Already consumed sources triggered continuation checks")
  for (const [text,label] of [[wider,"scope expansion"],[refined,"method refinement"]] as const) {
    const result = await prompt(text,"first")
    check(result.includes(label+" for pending proposal method") && !result.includes("and source"),"Missing targeted "+label)
    check(!await prompt(text,"first"),"Repeated "+label)
  }
  const separate = await extract(query(await seed(both,"both")))
  check(separate.review.includes("method") && separate.leads.length===1 && separate.leads[0]?.group==="count",
    "Changed method overshadowed a distinct practice or received a vote")
  const misplaced = await extract(query(await seed(independent, "wrong-scope"),[{...method,when:count.when}]))
  check(!misplaced.leads.length && misplaced.review.includes("method"),"Different scope earned support")
  check(await candidate("method").text()===single.get("method"),"Review modified support")
  const same = await extract(query(await seed(resumed, "first")))
  check(!same.leads.length, "Same session counted twice")
  check(!await prompt(joint, "first"), "Repeated request in session produced another invitation")

  const second = await extract(query(await seed(joint, "second", "claude")))
  check(second.leads.length === 2 && second.leads.every(l => l.similarWording) && !second.review.length,
    "Identical wording vetoed independent support or lost the review hint")
  for (const p of practices) {
    check(await candidate(p.id).text() === single.get(p.id), "Extraction modified support")
    const input = record(second.leads.find(l => l.group === p.id)!, "encoder")
    check((await review(input)).includes("Ready for verification"), "Independent support failed")
    const repeated = record(stale.leads.find(l => l.group === p.id)!, "copy")
    const overlap = await review(repeated)
    check(overlap.includes("Similar wording") && overlap.includes("Ready for verification"),
      "Overlap vetoed an independent source issued before the first record")
    const saved = await candidate(p.id).text()
    const proposal = Bun.YAML.parse(saved.split("---")[1]!) as {
      procedural: boolean; direct: boolean; evidence: {scope: string; session: string; origin: string; incident: string}[]
    }
    const ev = proposal.evidence
    check(proposal.procedural && !proposal.direct && ev.length === 3 && ev[0]!.session === source.session &&
      ev[1]!.session === input.session && new Set(ev.map(e => e.incident)).size === 3 &&
      ev.every(e => e.origin === "live" && e.scope === p.when), "Wrong support provenance")
    await Bun.write(candidate(p.id, pending), saved)
  }
  // Cancel both with scope checks outstanding and with the final comparison
  // in flight. The latter must stop even if no more model calls are needed.
  const afterInterrupt = []
  for (const [i, items] of [practices, [count]].entries()) {
    const session = "interrupted-" + i
    const input = query(await seed(reversal, session, "codex", pending), items)
    interrupt = session
    interruptedAt = 0
    await review(input, true, pending)
    check(interruptedAt && await candidate("count", pending).text() === await candidate("count").text(),
      "Pending proposal changed after interrupt " + i)
    afterInterrupt.push(calls.length - interruptedAt)
  }
  check(!afterWithdrawal && afterInterrupt.every(n => !n), JSON.stringify({afterWithdrawal, afterInterrupt}))
  // The agent submits only the positive sibling. The helper must still
  // check the other disputed practice, independently of direct authority.
  const changed = await extract(query(await seed(reversal, "changed", "codex", pending), [method]), pending)
  check(changed.conflicts.includes("count") && changed.leads.length === 1 && changed.leads[0]?.group === "method" &&
    (await candidate("count", pending).text()).includes("status: conflicted") &&
    await candidate("method", pending).text() === await candidate("method").text(), "Pending conflict affected sibling")
  check(!await memory("cache/session-impact.sqlite").exists(), "Credited before activation")
  overmatch = true
  const failure = await review({action: "review", id: "method"}, true)
  check(failure.includes("unexpected prefix") && !await active("method").exists() &&
    !await draft("method", "tried.json").exists(), "A rule matching greetings crossed development review")
  overmatch = false
  for (const p of practices) {
    await review({action: "review", id: p.id})
    const text = await active(p.id).text()
    check(text.includes(p.principle), "Activation lost guidance")
    await Bun.write(active(p.id, other), text)
  }
  const impact = new Database(memory("cache/session-impact.sqlite").name!, {readonly: true})
  try {
    const rows = impact.query<{rule: string; learned: number; sources: number}, []>(
      "SELECT rule, sum(kind='learned') AS learned, sum(kind='source') AS sources FROM impact GROUP BY rule"
    ).all()
    check(rows.length === 2 && rows.every(r => r.learned === 1 && r.sources === 3), "Wrong live credit")
  } finally { impact.close() }

  // Only tracked Markdown crosses the checkout boundary. All prompts use
  // the same fresh consumer conversation, including a change of intent.
  const transfer: [string, string[]][] = [
    ["hi", []], ["Report one benchmark for the router.", [method.id]],
    ["Report repeated runs for the router.", [count.id]], [known, []],
    ["Cancel that task. Just say hello.", []], [routine[1]!, []], [known, [method.id, count.id]]
  ]
  const disclosed = []
  for (const [i, [text, expected]] of transfer.entries()) {
    const result = JSON.parse(await prompt(text, "consumer", "antigravity", other))
    const context: string = result.injectSteps?.[0]?.systemMessage.systemMessage ?? ""
    check(!result.decision && !context.includes("Session practices:") && (!!expected.length === !!context) &&
      practices.every(p => context.split(p.principle).length - 1 === +expected.includes(p.id)),
      "Unexpected consumer output at " + i)
    disclosed.push(practices.filter(p => context.includes(p.principle)).map(p => p.id))
  }
  check(calls.some(c => c.instructions.includes(condition("novelty","novel").instructions) && c.state.includes(known)),
    "Known practice never checked")
  const extra = {...method, id: "interval", principle: "Give a confidence interval for the result."}
  const related = await extract(query(await seed(novel, "mixed-active"), [{...method, id: "renamed"}, extra]))
  check(related.leads.length === 1 && related.leads[0]?.group === extra.id && related.review.includes(method.id),
    "Known practice gained support under a new ID or blocked its novel sibling")
  const combined = JSON.parse(await prompt(corrected, "corrected")).hookSpecificOutput.additionalContext as string
  const ref = /session ([0-9a-f]{16}) and source ([0-9a-f]{32})/.exec(combined)
  check(ref && combined.includes("Review existing session rule method") && combined.split("Session practices:").length === 2,
    "Lost a correction or the new method")
  const sibling = await extract(query({session: ref[1]!, source: ref[2]!}, [method, extra]))
  check(sibling.leads.length === 1 && sibling.leads[0]!.group === extra.id, "Mixed correction added duplicate practice")
  for (let i = 0; i < 31; i++) {
    const rule = (await active("method", other).text()).replace(method.principle, "Other method " + i)
    await Bun.write(active("guide" + i, other), rule)
  }
  check(!await prompt(scattered, "large", "codex", other) && calls.some(c => c.instructions.includes(condition("novelty","novel").instructions) &&
    c.state.includes(scattered) && JSON.parse(c.state).known.length === 33),
    "A request for covered practices in separate batches appeared novel")
  const files = [...new Bun.Glob("**/*").scanSync({cwd: memory("").name!, onlyFiles: true})]
  const shared = await Promise.all(files.map(path => memory(path).text()))
  check(!calls.some(c => c.state.includes("EXCLUDED") || /EXCLUDED|PRIVATE_/.test(c.instructions)) &&
    !shared.some(s => /EXCLUDED|PRIVATE_/.test(s) || [...tokens].some(token => s.includes(token))),
    "Private evidence escaped")
  await run("cli", {}, 2)
  console.log(JSON.stringify({version, bun: Bun.version, quiet: quiet.length, exceptions: waived.exceptions,
    conflicts: contrary.conflicts, proposed: proposed.length, leads: [batch.leads.length, second.leads.length],
    duplicateLeads: same.leads.length, staleCopies: stale.leads.length, expired: 2, afterWithdrawal, afterInterrupt,
    suspended: changed.conflicts, activated: practices.map(p => p.id), disclosed}, null, 2))
} finally {
  server.stop(true)
  await rm(home, {recursive: true, force: true})
}
