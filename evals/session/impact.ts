// AC 6.1–6.2. Replay judged observations into a disposable checkout and
// reconcile the same authenticated dashboard payload that the browser reads.
import { Database } from "bun:sqlite"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { hash, version } from "../../session/rules.ts"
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
      const { sessions } = await response.json() as { sessions: ReturnType<typeof readSessions> }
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
      passed: 1, conclusive: 4, pending: 0, uncertain: 0, missing: 0, violations: 3, interventions: 3,
      intercepted: 1, corrected: 0
    }
    compare(counts.versions.total, [expected], "AC 6.1")
    const other = { ...operations.at(-1)!, event: hash("elsewhere"), missing: false, verdict: "pass" as const }
    recordSessions([...operations, ...operations, other,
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
      moment(7, "ambiguous", "stop", "inconclusive", { rule: "empty" }),
      moment(8, "gap", "result", "inconclusive", { rule: "empty", missing: true })
    ])
    const audit = await read()
    const grouped = byRule(audit.versions.total)
    const pr = grouped.find(r => r.rule === rule)!
    compare([grouped.length, pr.versions.length, pr.applicable, pr.passed, pr.conclusive,
      pr.interventions, pr.intercepted, pr.corrected, pr.repeats],
      [2, 2, 5, 1, 5, 4, 1, 1, 1], "AC 6.2 aggregate raw counts across versions")
    compare(outcomes(pr), [["passed","passed",1],["failed","failed",4]], "AC 6.1 first checks")
    compare(outcomes(grouped.find(r => r.rule === "empty")), [
      ["pending","pending",1],["uncertain","uncertain",1],["missing","missing evidence",1]
    ], "AC 6.2 distinct gaps")
    const revised = audit.versions.total.find(r => r.version === v2)
    compare(revised, {
      ...expected, version: v2, learned: 0, repeats: 1, applicable: 1, disclosed: 1, receipts: 0, delivered: 0,
      conclusive: 1, passed: 0, violations: 1, interventions: 1, intercepted: 0, corrected: 1
    }, "AC 6.2 post-action correction and repeated feedback")
    const empty = audit.versions.total.find(r => r.rule === "empty")!
    compare([empty.pending, empty.uncertain, empty.missing, empty.conclusive, empty.interventions],
      [1, 1, 1, 0, 0], "AC 6.2 empty denominators")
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
    const stored = await Bun.file(".lint-anything/cache/session-impact.sqlite").text()
    for (const excluded of [teacher, hash("session-2"), "Open a PR for the checkout fix.", hash("checkout"),
      hash("alpha"), hash("beta"), hash("unrelated"), "Open the requested PRs.", hash("same-conversation")]) {
      if (stored.includes(excluded) || JSON.stringify(busy).includes(excluded))
        throw new Error("Unexpected private evidence in counters or dashboard")
    }
    console.log(JSON.stringify({
      "AC 6.1": counts.versions.total,
      "AC 6.2": { versions: audit.versions.total, samples, inspectableAfterAging: aged.samples.length, coverage },
      sameConversation: { retryOrders: ["B then A", "A then B"], totals, linked },
      consecutiveStops: await consecutiveStops()
    }, null, 2))
  } finally {
    server.kill()
    await server.exited
  }
} finally {
  process.chdir(cwd)
  await rm(scratch, { recursive: true, force: true })
}
