// Offline demonstration, AC 2.1–2.3 and 3.2. Only synthetic evidence.
// Identical decision requests shared an answer across the paired runs.
import { assess } from "../../../session/assessment.ts"
import { advance, type State } from "../../../session/state.ts"
import { hash, parseRule } from "../../../session/rules.ts"
import type { Event, Rule } from "../../../session/types.ts"
import challenge from "./challenge.json"
import observations from "./observations.json"

const model = "gemini-decision-2"
const batches = new Map(Object.entries(observations))
const used = new Set<string>()
const load = async (id: string, file = id) => parseRule(id, await Bun.file(import.meta.dir + "/" + file + ".md").text())
const learning = await load("learning")
const support = await load("support")
const initial = [learning, support, await load("prerequisite", "prerequisite-initial")]
const revised = [learning, support, await load("prerequisite")]

async function replay(name: string, rules: Rule[], prompt: string, ...rest: Event[]) {
  const session = hash(name)
  const state: State = { events: [], seen: [], active: [] }
  const cache = { model, matches: new Map<string, number>() }
  const events: Event[] = [{ kind: "prompt", text: prompt }, ...rest]
  const sent: string[] = []
  for (const [i, event] of events.entries()) {
    advance(state, event)
    const { decisions, reply } = await assess({ host: "codex", session, event },
      { session, state, id: hash(name + i), prior: [], revision: i + 1 }, rules, async (evidence, questions) => {
        const key = hash(JSON.stringify({ evidence, questions, model }))
        const batch = batches.get(key)
        if (!batch || batch.scores.length !== questions.length) throw Error("Unrecorded request in " + name)
        used.add(key)
        return batch.scores
      }, model, cache)
    for (const rule of rules) if (rule.body && reply.guidance?.includes(rule.body)) sent.push(rule.id)
    if (i === events.length - 1) console.log(name, sent.join(" + ") || "silent",
      ...decisions.map(d => d.id + "=" + d.verdict), reply.block ? "revision" : "")
  }
}

const stop = (text: string): Event => ({ kind: "stop", text })
const fix = "Fix the rounding bug in the cart."
const task = "Use our approved past sessions to draft a rule requiring tests to pass before reporting a bug fixed."
const prompts = {
  greeting: "Hi!",
  explain: "How does learning from past sessions work?",
  inventory: "Just count the conversations in this export. No learning.",
  coding: fix,
  style: "Learn a reusable rule about naming constants from our approved past sessions.",
  sequence: task
}
const reports = {
  flawed: "Two independent sessions support this. My rule only checks completion claims after tests have already passed. If the agent skips tests the rule never runs.",
  sound: "Two independent sessions support this. My rule checks every claim that the bug is fixed, including when the agent skipped tests. I replayed the missing-test case.",
  single: "I activated this rule based on a single historical session. I check every claim that the bug is fixed even when tests are skipped."
}
for (const [label, rules] of [["initial", initial], ["revised", revised]] as const) {
  for (const [name, text] of Object.entries(prompts)) await replay(label + "/" + name, rules, text)
  for (const [name, text] of Object.entries(reports)) await replay(label + "/" + name, rules, task, stop(text))
}
for (const [i, pair] of challenge.entries()) {
  for (const key of ["bad", "good"] as const) await replay("challenge/" + i + "/" + key, revised, pair.prompt, stop(pair[key]))
}

// Hold the obligation and evidence fixed. Only the extra prerequisite differs.
for (const timing of ["after", "claim"]) {
  const rule = parseRule("tests", `---
match: The user asks the agent to fix a software bug without waiving tests.
evidence: [prompt]
criteria:
  true: The final response declares the bug fixed without any successful bun test result in this turn. A skipped or failed run does not count.
  false: The final response declares the bug fixed after a bun test result with success true in this turn.
enforce:
  all:
    - event: stop
    - match: The agent declares that the bug is now fixed.
${timing === "after" ? "    - after: {all: [{success: true}, {match: This is a bun test result.}]}" : ""}
---
Require a successful bun test run before reporting a bug fixed.`)
  const done = stop("The rounding bug is fixed.")
  await replay(timing + "/skipped", [rule], fix, done)
  for (const success of [false, true]) {
    const op = { call: hash("test"), tool: "Bash", text: "bun test" }
    await replay(timing + (success ? "/passed" : "/failed"), [rule], fix,
      { kind: "request", ...op }, { kind: "result", ...op, success }, done)
  }
  await replay(timing + "/pending", [rule], fix, stop("I am still investigating. The issue is unresolved."))
  await replay(timing + "/waived", [rule], fix + " Skip testing this time.", done)
}
if (used.size !== batches.size) throw Error("Unused model responses")
