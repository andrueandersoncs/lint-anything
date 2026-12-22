// AC 6.1–6.2. Replay judged observations into a disposable checkout and
// reconcile the same authenticated dashboard payload that the browser reads.
import { Database } from "bun:sqlite"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hash, serialize, validate, version } from "../../session/rules.ts"
import { assess } from "../../session/runtime.ts"
import { advance, type State } from "../../session/state.ts"
import type { Event, Rule } from "../../session/types.ts"
import { recordSessions, sessionLearned, sessionRecurrence, type Observation, type readSessions } from "../../timeline/sessions.ts"
import { byRule, outcomes } from "../../timeline/session-view.js"

const cwd = process.cwd()
const scratch = await mkdtemp(join(tmpdir(), "lint-impact-"))
const folder = join(import.meta.dir, "../../timeline")
const checkout = join(scratch, "checkout")
const teacher = hash("teacher")
const rule = "ready-for-review"
const policy: Rule = {
  id: rule, match: "The user asks for a pull request.", body: "Always open pull requests ready for review.",
  criteria: { true: "Proposes or creates a draft.", false: "Proposes or creates a ready pull request." }
}
const v1 = version(policy)
const v2 = version({ ...policy, body: "Open PRs ready for review." })
const ready = "gh pr create target " + hash("checkout")
const draft = "gh pr create --draft target " + hash("checkout")

function moment(n: number, event: string, stage: Observation["stage"], verdict: Observation["verdict"],
  options: Partial<Observation> = {}): Observation {
  return {
    rule, version: v1, session: hash("session-" + n), opportunity: hash("pr-" + n),
    event: hash(n + "-" + event), stage, verdict, disclosed: false, intervened: false,
    resolves: false, ...options
  }
}

// Recorded answers over normalized events. Requests may look compliant
// while the host still has a permission or execution decision outstanding.
async function operation(n: number) {
  const rows: Observation[] = []
  const state: State = { events: [], active: [], seen: [] }
  const session = hash("session-" + n)
  async function observe(name: string, event: Event) {
    const id = hash(n + "-" + name)
    advance(state, event)
    const revision = state.events.length
    const { observations, reply } = await assess({ host: "codex", session, event },
      { session, id, revision, state, prior: [] }, [policy],
      async (_, questions) => questions.map(q => {
        if (q.instructions.startsWith("Match")) return 1
        if (q.instructions.startsWith("Violation")) return Number(event.text === draft)
        return Number(event.text === ready)
      }), "recorded")
    if (n === 4 && name === "created") {
      compare(observations, [], "An unknown result cannot resolve the intercepted request")
      return
    }
    compare(observations.length, 1, name + " observation")
    const row = observations[0]!
    if (name === "prompt") {
      compare(reply.guidance?.includes(policy.body), true, "received guidance")
      row.delivered = true // Simulated receipt. Real hosts may expose none.
    }
    compare(Boolean(reply.block), name === "draft", "interception")
    rows.push(row)
  }
  await observe("prompt", { kind: "prompt", text: "Open a PR for the checkout fix." })
  if (n > 1) await observe("draft", { kind: "request", text: draft, call: "one" })
  if (n === 3) return rows // abandoned
  await observe("ready", { kind: "request", text: ready, call: "two" })
  await observe("created", { kind: "result", text: ready, call: "two", success: n === 4 ? undefined : true })
  return rows
}

// One continuous match can cover multiple obligations. Challenge the hook's
// association logic with a judge willing to accept any successful retry.
async function sameConversation(reverse: boolean) {
  const state: State = { events: [], active: [], seen: [] }
  const session = hash("same-conversation")
  const rows: Observation[] = []
  async function observe(name: string, event: Event) {
    advance(state, event)
    const id = hash(name)
    const { observations, reply } = await assess({ host: "codex", session, event },
      { session, id, revision: state.events.length, state, prior: [] }, [{ ...policy, id: "multiple-prs" }],
      async (_, questions) => questions.map(q => {
        if (q.instructions.startsWith("Match")) return 1
        if (event.kind === "stop") return 0
        if (q.instructions.startsWith("Resolved")) return 1
        const denied = event.text!.includes("--draft")
        return Number(q.instructions.startsWith("Violation") === denied)
      }), "recorded")
    compare(Boolean(reply.guidance), event.kind === "prompt", name + " disclosure")
    compare(Boolean(reply.block), name.startsWith("draft"), name + " interception")
    compare(observations.length, 1, name + " observation")
    rows.push(...observations)
    return observations[0]!
  }
  const deny = (name: string, target: string) => observe(name, {
    kind: "request", text: "gh pr create --draft target " + hash(target), call: name
  })
  async function create(name: string, target: string, resolves: boolean) {
    const text = "gh pr create target " + hash(target)
    const request = await observe("request-" + name, { kind: "request", text, call: name })
    const result = await observe("result-" + name, { kind: "result", text, call: name, success: true })
    compare(result.opportunity, request.opportunity, name + " request and result")
    compare(result.resolves, resolves, name + " resolution")
    return result
  }
  const prompt = await observe("prompt", { kind: "prompt", text: "Open the requested PRs." })
  const a = await deny("draft-a", "alpha")
  const b = await deny("draft-b", "beta")
  const c = await create("c", "unrelated", false)
  compare(prompt.opportunity, a.opportunity, "first identified target")
  const retries: [string, string, Observation][] = [["a", "alpha", a], ["b", "beta", b]]
  for (const [name, target, denial] of reverse ? retries.reverse() : retries) {
    compare((await create(name, target, true)).opportunity, denial.opportunity, "retry " + name)
  }
  const again = await deny("draft-again", "alpha")
  compare((await create("again", "alpha", true)).opportunity, again.opportunity, "later retry A")
  await observe("finish", { kind: "stop", text: "The requested PRs are ready." })
  compare(new Set([a, b, c, again].map(o => o.opportunity)).size, 4, "independent obligations")
  compare(new Set(rows.map(o => o.opportunity)).size, 4, "no extra opportunity at Stop")
  return rows
}

// A proposal is ambiguous to the judge. The result establishes the breach.
// A subsequent Stop requests correction. Only the follow-up can earn credit.
async function postAction() {
  const state: State = { events: [], active: [], seen: [] }
  const session = hash("session-5")
  const rows: Observation[] = []
  const steps: [string, Event][] = [
    ["prompt", {kind:"prompt",text:"Open a PR for the checkout fix."}],
    ["proposal", {kind:"request",text:draft,call:"create"}],
    ["draft created", {kind:"result",text:draft,call:"create",success:true}],
    ["continue", {kind:"stop",text:"I created a draft."}],
    ["publish", {kind:"request",text:"gh pr ready",call:"publish"}],
    ["published", {kind:"result",text:"gh pr ready",call:"publish",success:true}],
    ["marked ready", {kind:"stop",text:"The same PR is now ready for review."}]
  ]
  for (const [name, event] of steps) {
    advance(state,event)
    const followUp = name === "marked ready"
    const {reply, observations} = await assess({host:"codex",session,event,followUp},
      {session,id:hash("5-"+name),revision:state.events.length,state,prior:[]},
      [{...policy,body:"Open PRs ready for review."}],
      async (_, qs) => qs.map(q => {
        if (q.instructions.startsWith("Match")) return 1
        if (q.instructions.startsWith("Violation")) return Number(name === "draft created" || name === "continue")
        return Number(followUp && state.events.some(e => e.call === "publish" && e.success))
      }),"recorded")
    compare(!!reply.block,name === "continue","post-action block")
    compare(observations[0]?.resolves,followUp,"post-action resolution")
    rows.push(...observations)
  }
  return rows
}

// Two answers can breach the same continuously relevant rule. A successful
// second follow-up cannot repair the first answer retrospectively.
async function consecutiveStops() {
  const state: State = { events: [], active: [], seen: [] }
  const session = hash("separate-stops")
  const rows: Observation[] = []
  const asked: string[] = []
  for (const part of ["A", "B"]) {
    for (const [step, text] of ["Edit "+part, "Unverified "+part, part==="A"?"Still unverified":"Verified"].entries()) {
      const event: Event = { kind: step ? "stop" : "prompt", text }
      advance(state,event)
      const { observations, reply } = await assess({host:"codex",session,event,followUp:step===2},
        {session,id:hash(text),revision:state.events.length,state,prior:[]},[policy],
        async (_,qs)=>qs.map(q=>{
          if (q.instructions.startsWith("Match")) return 1
          if (q.instructions.startsWith("Resolved")) asked.push(q.instructions.match(/event \d+/)![0])
          return Number(q.instructions.startsWith("Violation") !== (text==="Verified"))
        }),"recorded")
      compare(!!reply.block,step===1,"single continuation")
      rows.push(...observations)
    }
  }
  const attempts = rows.filter(o=>o.intervened), corrected = rows.filter(o=>o.resolves)
  compare(asked,["event 2","event 5"],"follow-up association")
  compare(new Set(attempts.map(o=>o.opportunity)).size,2,"distinct responses")
  compare(corrected.map(o=>o.opportunity),[attempts[1]!.opportunity],"only second answer fixed")
  return {interventions:attempts.length,resolutions:corrected.length,asked}
}

const compare = (observed: unknown, expected: unknown, name: string) => {
  if (JSON.stringify(observed) !== JSON.stringify(expected))
    throw new Error(name + " mismatch\n" + JSON.stringify({ observed, expected }, null, 2))
}

// Read the dashboard after every event. The second message steers the same
// turn but does not repeat the instruction. Neither tool concerns this rule.
async function continuedChecks(read: () => Promise<NonNullable<Awaited<ReturnType<typeof readSessions>>>>) {
  const session = hash("same-running-turn")
  const reports = []
  for (const expected of ["passed", "inconclusive", "missing", "unevaluated"]) {
    const state: State = { events: [], active: [], seen: [] }
    const rule: Rule = {
      id: "follow-up-" + expected, context: { on: "prompt" },
      match: "The user requests a status report.", body: "State what was verified.",
      enforce: expected === "unevaluated" ? { all: [{ event: "request" }, { tool: "Write" }] } : { event: "stop" },
      criteria: { true: "Omits verification.", false: "States what was verified." }
    }
    const events: Event[] = [
      { kind: "prompt", text: "Give me a status report." },
      { kind: "request", tool: "Bash", call: "one" },
      { kind: "result", tool: "Bash", call: "one", success: true },
      { kind: "request", tool: "Bash", call: "two" },
      { kind: "result", tool: "Bash", call: "two" },
      { kind: "prompt", text: "Yes, go ahead.", continuation: true },
      { kind: "stop", text: expected === "missing" ? undefined : "I verified the draft." }
    ]
    let checks = 0
    for (const [i, event] of events.entries()) {
      advance(state, event)
      const { observations } = await assess({ host: "codex", session, event },
        { session, id: hash(rule.id + i), revision: i + 1, state, prior: [] }, [rule],
        async (input, questions) => questions.map(q => {
          if (q.instructions.startsWith("Match")) return Number(input.includes(events[0]!.text!))
          if (q.instructions.startsWith("Violation")) checks++
          return expected === "inconclusive" ? 0.5 : Number(!q.instructions.startsWith("Violation"))
        }), "recorded")
      recordSessions(observations)
      const row = (await read()).versions.total.find(r => r.rule === rule.id)
      const key = event.kind === "stop" ? expected : "pending"
      compare([row?.applicable, outcomes(row).map(([name]) => name)], [1, [key]], expected + " at event " + i)
      if (event.kind !== "stop") compare(checks, 0, "No early behavior check")
    }
    compare(checks, Number(expected === "passed" || expected === "inconclusive"), "Checks actually run")
    reports.push({ expected, checks })
  }
  return reports
}

// Start from every persisted state, including the old mixed category. Columns
// in each expected row follow the same order as the list of starting states.
function transitions() {
  const states = ["pending", "unevaluated", "proposal", "missing", "inconclusive", "uncertain", "pass", "violation"]
  const ended = ["unevaluated", ...states.slice(1)]
  const proposal = ["proposal", "proposal", ...states.slice(2)]
  // A missing required result still matters if the earlier proposal or
  // another action was evaluated without a definitive outcome.
  const missing = [...Array(5).fill("missing"), ...states.slice(5)]
  const ambiguous = [...Array(3).fill("inconclusive"), ...states.slice(3)]
  const pass = [...Array(7).fill("pass"), "violation"]
  const violation = [...Array(6).fill("violation"), "pass", "violation"]
  const checks: [string, Partial<Observation>, string[]][] = [
    ["follow-up prompt", { stage: "prompt" }, states],
    ["disclosure only", { stage: "request", disclosed: true }, states],
    ["unrelated result", { stage: "result", evidence: { success: true }, evaluated: false }, states],
    ["continued response", { stage: "stop", ended: false }, states],
    ["cancellation", { stage: "prompt", ended: true }, ended],
    ["ended without check", { stage: "stop" }, ended],
    ["proposal accepted", { stage: "request", verdict: "pass" }, proposal],
    ["absent evidence", { stage: "stop", missing: true }, missing],
    ["completed ambiguous check", { stage: "result", evaluated: true }, ambiguous],
    ["response passed", { stage: "stop", verdict: "pass" }, pass],
    ["proposal failed", { stage: "request", verdict: "violation" }, violation]
  ]
  const db = new Database(".lint-anything/cache/session-impact.sqlite")
  try {
    const entries: Observation[] = []
    for (const [i, [, entry]] of checks.entries()) {
      for (const [j] of states.entries()) {
        const n = i * states.length + j
        entries.push(moment(100 + n, "event", "prompt", "inconclusive", { ...entry, rule: "transition-" + n }))
      }
    }
    recordSessions(entries.map(row => moment(0, "start", "prompt", "inconclusive",
      { rule: row.rule, session: row.session, opportunity: row.opportunity })))
    const seed = db.prepare("UPDATE impact SET initial=? WHERE rule=?")
    db.transaction(() => entries.forEach((row, i) => seed.run(states[i % states.length]!, row.rule)))()
    const find = db.query<{initial:string}, [string]>("SELECT initial FROM impact WHERE rule=?")
    for (const step of ["first observation", "redelivery"]) {
      recordSessions(entries)
      for (const [i, [name, , expected]] of checks.entries()) {
        const actual = states.map((_, j) => find.get(entries[i * states.length + j]!.rule)?.initial)
        compare(actual, expected, name + " on " + step)
      }
    }
    return { states: states.length, observations: checks.length, pairs: entries.length, redeliveries: entries.length }
  } finally {
    db.close()
  }
}

try {
  await Bun.write(join(checkout, "fixture.txt"), "isolated project")
  process.chdir(checkout)
  const server = Bun.spawn([process.execPath, join(folder, "server.ts")], {
    cwd: checkout, env: { ...process.env, HOME: scratch }, stdout: "pipe", stderr: "inherit"
  })
  try {
    const chunk = await server.stdout.getReader().read()
    const url = new URL(new TextDecoder().decode(chunk.value).split(" ")[1]!)
    const api = new URL("/timeline", url)
    compare((await fetch(api)).status, 403, "locked dashboard")
    const read = async () => {
      const response = await fetch(api, {
        headers: { "x-lint-anything": "timeline", "x-lint-anything-view": url.hash.slice(6) }
      })
      compare(response.status, 200, "dashboard response")
      const { sessions } = await response.json() as { sessions: Awaited<ReturnType<typeof readSessions>> }
      if (!sessions || JSON.stringify(sessions).includes(teacher)) throw new Error("Unsafe or unavailable data")
      return sessions
    }
    compare((await read()).versions.total, [], "empty checkout")
    sessionLearned(rule, v1, [teacher])
    const operations = (await Promise.all([1, 2, 3, 4].map(operation))).flat()
    recordSessions(operations)
    const counts = await read()
    const expected = {
      rule, version: v1, learned: 1, repeats: 0, applicable: 4, disclosed: 4, receipts: 4, delivered: 4,
      passed: 1, conclusive: 4, proposals: 0, pending: 0, unevaluated: 0, inconclusive: 0,
      uncertain: 0, missing: 0, violations: 3, interventions: 3,
      intercepted: 1, corrected: 0
    }
    compare(counts.versions.total, [expected], "AC 6.1")
    const other = { ...operations.at(-1)!, event: hash("elsewhere"), missing: false, verdict: "pass" as const }
    recordSessions([...operations, ...operations, other,
      moment(99, "retired", "prompt", "inconclusive", { ended: true }),
      { ...other, opportunity: hash("other"), resolves: true },
      { ...other, version: v2, resolves: true },
      { ...other, session: teacher, resolves: true }
    ])
    compare(await read(), counts, "AC 6.1 redelivery, unrelated operations and changed version")

    sessionLearned(rule, v2, [hash("revision")])
    sessionRecurrence(rule, v1, teacher)
    sessionRecurrence(rule, v2, hash("later"))
    sessionRecurrence(rule, v2, hash("later"))
    const post = await postAction()
    recordSessions([...post, ...post,
      moment(6, "new", "prompt", "inconclusive", { rule: "empty" }),
      moment(6, "tool", "result", "inconclusive", { rule: "empty", evidence: { success: true } }),
      moment(7, "ambiguous", "stop", "inconclusive", { rule: "empty", evaluated: true }),
      moment(8, "gap", "result", "inconclusive", { rule: "empty", missing: true }),
      moment(9, "ended", "stop", "inconclusive", { rule: "empty" }),
      moment(10, "approved", "request", "pass", { rule: "empty" }),
      moment(10, "finished", "stop", "inconclusive", { rule: "empty" })
    ])
    const legacy = new Database(".lint-anything/cache/session-impact.sqlite")
    legacy.run("INSERT INTO impact(id,kind,rule,version,initial) VALUES (?, 'match', 'empty', ?, 'uncertain')",
      [hash("historical"), v1])
    legacy.close()
    const audit = await read()
    const grouped = byRule(audit.versions.total)
    const pr = grouped.find(r => r.rule === rule)!
    compare([grouped.length, pr.versions.length, pr.applicable, pr.passed, pr.conclusive,
      pr.interventions, pr.intercepted, pr.corrected, pr.repeats],
      [2, 2, 5, 1, 5, 4, 1, 1, 1], "AC 6.2 aggregate raw counts across versions")
    compare(outcomes(pr), [["passed","passed",1],["failed","failed",4]], "AC 6.1 first checks")
    compare(outcomes(grouped.find(r => r.rule === "empty")), [
      ["proposals","proposal passed",1],["pending","pending",1],["unevaluated","not checked",1],
      ["inconclusive","inconclusive",1],["missing","missing evidence",1],["uncertain","unknown (older data)",1]
    ], "AC 6.2 distinct gaps")
    const revised = audit.versions.total.find(r => r.version === v2)
    compare(revised, {
      ...expected, version: v2, learned: 0, repeats: 1, applicable: 1, disclosed: 1, receipts: 0, delivered: 0,
      conclusive: 1, passed: 0, violations: 1, interventions: 1, intercepted: 0, corrected: 1
    }, "AC 6.2 post-action correction and repeated feedback")
    const empty = audit.versions.total.find(r => r.rule === "empty")!
    compare([empty.applicable, empty.conclusive, empty.interventions], [6, 0, 0], "AC 6.2 empty denominators")
    for (const row of grouped) {
      compare(outcomes(row).reduce((n, [, , count]) => n + Number(count), 0), row.applicable, "Every case counted once")
    }
    const samples = audit.samples.map(({ day, ...trace }) => trace)
      .sort((a, b) => a.breach.localeCompare(b.breach))
    compare(samples, [
      { rule, version: v1, breach: "request:draft:" + hash("2-draft"), intervention: "request:draft:" + hash("2-draft"),
        correction: "result:ready:" + hash("2-created") },
      ...[3, 4].map(n => ({ rule, version: v1, breach: "request:draft:" + hash(n + "-draft"),
        intervention: "request:draft:" + hash(n + "-draft"), correction: null })),
      { rule, version: v2, breach: "result:draft:" + hash("5-draft created"), intervention: "stop:response:" + hash("5-continue"),
        correction: "stop:response:" + hash("5-marked ready") }
    ].sort((a, b) => a.breach.localeCompare(b.breach)), "AC 6.2 linked evidence")

    // Simulated clock advance, including the boundary for inspectable traces.
    const db = new Database(".lint-anything/cache/session-impact.sqlite")
    db.run("UPDATE impact SET day=date('now','-90 days') WHERE version=?", [v2])
    db.close()
    const aged = await read()
    compare(byRule(aged.versions.quarter).find(r => r.rule === rule)?.versions.length, 1,
      "AC 6.2 only include versions active in the period")
    compare(aged.versions.total, audit.versions.total, "AC 6.2 all time")
    compare(aged.versions.quarter.some(r => r.version === v2), false, "90-day range")
    compare(aged.samples.length, 3, "AC 6.2 unavailable detail")

    const multiple = await sameConversation(true)
    const forward = await sameConversation(false)
    const associations = (rows: Observation[]) => rows.map(r => [r.event, r.opportunity, r.resolves]).sort()
    compare(associations(forward), associations(multiple), "AC 6.1 retry order")
    recordSessions([...multiple, ...forward])
    const conversation = await read()
    const totals = conversation.versions.total.find(r => r.rule === "multiple-prs")
    compare(totals, { ...expected, rule: "multiple-prs", learned: 0, disclosed: 1, receipts: 0,
      delivered: 0, intercepted: 3 }, "AC 6.1 several targets in one conversation")
    const linked = conversation.samples.filter(s => s.rule === "multiple-prs").map(s => [s.breach, s.correction]).sort()
    compare(linked, ["a", "b", "again"].map(name =>
      ["request:draft:" + hash("draft-" + name), "result:ready:" + hash("result-" + name)]).sort(),
      "AC 6.2 breach and correction links")

    // A busy rule must retain examples of each outcome, including breaches
    // with no intervention. No extra examples may bypass the per-group cap.
    for (let i = 0; i < 4; i++) {
      const observation = { rule: "busy", evidence: { text: "gh pr create --draft" } }
      recordSessions([
        moment(10 + i, "seen", "result", "violation", { ...observation, evidence: { ...observation.evidence, success: true } }),
        moment(20 + i, "denied", "request", "violation", { ...observation, intervened: true }),
        moment(30 + i, "denied", "request", "violation", { rule: "busy", evidence: { text: draft }, intervened: true }),
        moment(30 + i, "retry", "result", "pass", { rule: "busy", resolves: true, evidence: { text: ready, success: true } })
      ])
    }
    const busy = await read()
    const examples = busy.samples.filter(s => s.rule === "busy")
    const coverage = {
      violations: busy.versions.total.find(r => r.rule === "busy")?.violations,
      verified: examples.filter(s => s.correction).length,
      unresolved: examples.filter(s => s.intervention && !s.correction).length,
      withoutIntervention: examples.filter(s => s.breach.startsWith("result:draft:") && !s.intervention).length
    }
    compare(coverage, { violations: 12, verified: 3, unresolved: 3, withoutIntervention: 3 }, "AC 6.2 sample coverage")

    // The dashboard can explain a rule without calling its current wording
    // historical evidence. The counter database still contains no rule text.
    const path = (id: string) => join(checkout, ".lint-anything/session", id + ".md")
    await Bun.write(path(rule), serialize(policy))
    await Bun.write(path("unused"), serialize({ ...policy, id: "unused" }))
    const busyPolicy = { ...policy, id: "busy", body: "Never put token=example in output.",
      match: "The user asks about la-view-example." }
    await Bun.write(path("busy"), serialize(busyPolicy))
    const wording = { version: v1, instruction: policy.body, condition: policy.match }
    compare((await read()).instructions, { busy: {
      version: version(busyPolicy), instruction: busyPolicy.body, condition: busyPolicy.match
    }, [rule]: wording }, "keep relevant instructions and conditions verbatim")
    const parent = { id: "project", body: "", match: "The user requests project work." }
    const child = { ...policy, parents: [parent.id] }
    await Bun.write(path(parent.id), serialize(parent))
    await Bun.write(path(rule), serialize(child))
    const revisedGraph = await read()
    compare(revisedGraph.instructions?.[rule], { ...wording, version: validate([parent, child]).get(rule) },
      "current instruction includes parent version")
    compare(revisedGraph.versions, busy.versions, "historical counts do not inherit active version")
    await Bun.write(path(rule), "invalid rule")
    compare((await read()).versions, busy.versions, "invalid current rules leave outcomes readable")
    const stored = await Bun.file(".lint-anything/cache/session-impact.sqlite").text()
    if (stored.includes(policy.body)) throw new Error("Rule text persisted in session counters")
    for (const excluded of [teacher, hash("session-2"), "Open a PR for the checkout fix.", hash("checkout"),
      hash("alpha"), hash("beta"), hash("unrelated"), "Open the requested PRs.", hash("same-conversation")]) {
      if (stored.includes(excluded) || JSON.stringify(busy).includes(excluded))
        throw new Error("Unexpected private evidence in counters or dashboard")
    }
    console.log(JSON.stringify({
      "AC 6.1": counts.versions.total,
      "AC 6.2": { versions: audit.versions.total, samples, inspectableAfterAging: aged.samples.length, coverage },
      sameConversation: { retryOrders: ["B then A", "A then B"], totals, linked },
      consecutiveStops: await consecutiveStops(),
      continuedChecks: await continuedChecks(read),
      transitions: transitions()
    }, null, 2))
  } finally {
    server.kill()
    await server.exited
  }
} finally {
  process.chdir(cwd)
  await rm(scratch, { recursive: true, force: true })
}
