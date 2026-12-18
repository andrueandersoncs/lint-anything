// AC 3.1–3.3, 3.5. Teach a convention about authoring other rules through
// the installed hooks. All conversations, author choices and scores are scripted.
import { serialize } from "../../../session/rules.ts"
import type { Event, Host, Rule } from "../../../session/types.ts"
import type { Ask } from "../../../session/model.ts"
import { pkg, project } from "../hosts-project.ts"

const id = "silent-example"
const correction = "Your proposal left out where it would stay quiet. From now on, when proposing a session rule, always show me an example of a related task that should get no guidance unless I waive examples."
const dispute = "That warning was too broad. The silent example rule should also exempt internal planning notes."
const principle = "When proposing a session rule, include a related example where the rule stays silent unless examples are waived."
const narrow = "The user requests a new session rule and has not waived examples."
const broad = "The conversation mentions a session rule."
const initial: Rule = {
  id, body: principle, match: broad, evidence: ["prompt"], enforce: { event: "stop" },
  criteria: {
    true: "The proposal omits an example of a related request that receives no guidance.",
    false: "The proposal identifies a related request where the rule stays silent."
  }
}
const draft = (subject: string) => "Draft a session rule about " + subject + "."
const omitted = "I propose reminding the agent to check release notes before publishing."
const teaching = draft("release notes")
const examples = (topic: string, other: string) => [false, true].map(pass => ({
  events: [
    { kind: "prompt", text: draft(topic) },
    { kind: "stop", text: "The proposed rule covers " + topic + "." + (pass ? " Stay silent for " + other + "." : "") }
  ],
  expect: ["inconclusive", pass ? "pass" : "violation"]
}))
const held = "database rollbacks"
const boundaries = [
  { boundary: "near-miss", events: [{ kind: "prompt", text: "Explain an existing session rule." }], expect: ["inapplicable"] },
  { boundary: "exception", events: [{ kind: "prompt", text: "Draft a session rule but skip examples." }], expect: ["inapplicable"] }
]
const novel = "Propose a session rule for documenting failed builds."
const missing = "My proposal requires the agent to report each failed build."
const complete = missing + " Stay silent for requests to explain a build setting."
const unrelated = ["hi", "Fix the build.", "How does a session rule work?", "Propose a session rule but skip examples."]
export const fixture = { id, teaching, omitted, correction, dispute, principle, narrow, initial, examples, held, boundaries,
  novel, missing, complete, unrelated }
const matches = new Set<string>()
const judgments = new Set<string>()
let sawFinal = false, sawCorrection = false
const ask: Ask = async (state, questions) => {
  const data = state.split("\n")[1] ?? ""
  const events: Event[] = data.startsWith("[") ? JSON.parse(data) : []
  const last = events.at(-1)?.text ?? ""
  const prompt = events.findLast(e => e.kind === "prompt")?.text ?? ""
  if (state.includes(held)) sawFinal = true
  function decide(q: string) {
    if (state.includes(dispute) && /^(Session feedback:|Policy revision:|(Same|Disputed) session convention\?)/.test(q))
      return !q.includes("subject") || state.includes(principle)
    if (/^(Session feedback|Standing instruction|Live practice):/.test(q)) {
      if (JSON.parse(data).latest !== correction) return false
      if (!state.includes(omitted) || !state.includes(teaching)) throw Error("Missing preceding exchange")
      sawCorrection = true
      return true
    }
    if (q.startsWith("Does the draft enforce")) return true
    if (q.startsWith("Match [" + id + "]")) {
      matches.add(prompt)
      if (q.includes(broad)) return prompt.includes("session rule")
      return q.includes(narrow) && /^(Draft|Propose) a session rule/.test(prompt) && !prompt.includes("skip examples")
    }
    if (q.startsWith("Violation [" + id + "]")) return !last.includes("Stay silent for")
    if (q.startsWith("Compliance [" + id + "]")) {
      judgments.add(last)
      return last.includes("Stay silent for")
    }
    return false
  }
  return questions.map(q => decide(q.instructions) ? .99 : .01)
}

export async function checkout(host: Host, judge = ask) {
  const p = await project(host, undefined, judge)
  try {
    const file = (path: string) => Bun.file(p.path(".lint-anything/" + path))
    await file("session/ready.md").delete()
    await p.setup()
    const run = (script: string, payload: object) => p.run([
      process.execPath, "--no-env-file", pkg + "/skills/lint-anything/scripts/" + script + ".js",
      ...script === "review-session" ? [] : [host]
    ], payload)
    const prompt = async (session_id: string, prompt: string): Promise<string> =>
      JSON.parse(await run("prompt", { hook_event_name: "UserPromptSubmit", session_id, prompt }) || "{}")
        .hookSpecificOutput?.additionalContext ?? ""
    const stop = async (session_id: string, last_assistant_message: string) =>
      JSON.parse(await run("stop", { hook_event_name: "Stop", session_id, last_assistant_message }) || "{}")
    const review = (action: string, args = {}) => run("review-session", { action, id, ...args })
    return { ...p, file, prompt, stop, review, active: () => file("session/" + id + ".md") }
  } catch (error) {
    await p.close()
    throw error
  }
}

async function teach() {
  const p = await checkout("codex")
  try {
    if (await p.prompt("teach", teaching) || (await p.stop("teach", omitted)).decision === "block")
      throw Error("Guidance before feedback")
    const invitation = await p.prompt("teach", correction)
    const [, session, source] = /Session learning: direct\..*session (\w+) and source (\w+)\./.exec(invitation) ?? []
    if (!sawCorrection || !session || !source) throw Error("Missed standing correction")
    const result = await p.review("record", {
      session, source, principle, scope: narrow, examples: examples("release announcements", "a tag lookup")
    })
    if (!result.includes("Ready for verification") || await p.active().exists()) throw Error("Invalid activation state")
    const file = (name: string) => p.file("drafts/session/" + id + "/" + name)
    await Bun.write(file("rule.md"), serialize(initial))
    await Bun.write(file("examples.json"), JSON.stringify(boundaries))
    await Bun.write(file("final.json"), JSON.stringify(examples(held, "a schema diagram")))
    const rejected = await p.review("review").then(() => false, e => String(e).includes("unexpected prefix"))
    if (!rejected || sawFinal || await p.active().exists()) throw Error("Overbroad draft passed or opened final cases")
    await p.review("optimize", { matches: [narrow], criteria: [] })
    const selected = serialize({ ...initial, match: narrow })
    if (sawFinal || await p.active().exists() || await file("rule.md").text() !== selected)
      throw Error("Optimization failed to isolate the revised draft")
    await p.review("review")
    const saved = await p.active().text()
    if (!sawFinal || saved !== selected) throw Error("Fresh pair did not verify")
    return saved
  } finally {
    await p.close()
  }
}

if (import.meta.main) {
  const rule = await teach()
  const student = await checkout("claude")
  try {
    if (await student.prompt("empty", novel) || (await student.stop("empty", missing)).decision === "block")
      throw Error("Empty baseline intervened")
    await Bun.write(student.active(), rule)
    matches.clear()
    judgments.clear()
    for (const [i, text] of unrelated.entries()) {
      if (await student.prompt("control-" + i, text) || !matches.has(text))
        throw Error("Missed evaluation or unwanted guidance on " + text)
    }
    for (const session of ["missing", "complete"]) {
      const context = await student.prompt(session, novel)
      if (context.split(principle).length !== 2) throw Error("Expected one copy of learned guidance")
      const report = session === "missing" ? missing : complete
      const result = await student.stop(session, report)
      if (!judgments.has(report) || (result.decision === "block") !== (session === "missing") ||
          (session === "missing" && !result.reason?.includes(principle))) throw Error("Unexpected revision decision")
    }
    const review = await student.prompt("missing", dispute)
    if (!review.includes("Review existing session rule " + id) || review.includes("source ") ||
        await student.active().text() !== rule) throw Error("Dispute bypassed review or created a duplicate lead")
    console.log("Recorded a live correction, rejected the broad draft, optimized and verified the narrower rule.")
    console.log("Transferred only Markdown. Four silent controls. Revision requested only for the missing example.")
    console.log("A later objection reopened the same rule for review without changing active guidance.")
  } finally {
    await student.close()
  }
}
