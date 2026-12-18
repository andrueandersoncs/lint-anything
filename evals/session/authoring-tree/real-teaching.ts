// Reuse the same synthetic teaching and transfer exchanges with real
// decisions. Only an explicit live run can send synthetic data to Gemini.
import { planRequests } from "../../../src/decision-model.ts"
import { hash, serialize } from "../../../session/rules.ts"
import type { Rule } from "../../../session/types.ts"
import type { Ask } from "../../../session/model.ts"
import { model, url } from "../incremental-plan.ts"
import { here, recorded } from "./decision.ts"
import { checkout, fixture } from "./feedback.ts"

const { id, teaching, omitted, correction, dispute, principle, narrow, examples, initial, boundaries, held,
  novel, missing, complete, unrelated } = fixture
const name = "teaching-scores"
const scores = () => Bun.file(here(name + ".json"))
type Batch = { requests: number; tokens: number; scores: number[] }
const ledger = async (): Promise<Record<string, Batch>> => await scores().exists() ? scores().json() : {}
const previous = await ledger()
const ask = await recorded(name)
const used = new Set<string>()
type Criteria = NonNullable<Rule["criteria"]>
let budget = 290 - Object.values(previous).reduce((s, row) => s + row.requests, 0)
let failed = false, sawPrior = false, openedFinal = false
let restriction: number | undefined
const reserve = "removing unused feature flags"
let openedReserve = false
const third = "announcing service outages"
let openedThird = false
const matches = new Set<string>()
const evaluated = new Set<string>()
const judge: Ask = async (evidence, questions) => {
  try {
    const key = hash(JSON.stringify({ model, url, evidence, questions }))
    if (!used.has(key) && !previous[key]) {
      budget -= planRequests(evidence, questions, { model, format: "gemini" }).requests.length
      if (budget < 0) throw Error("Budget exhausted")
    }
    used.add(key)
    const answers = await ask(evidence, questions)
    if (evidence.includes(dispute)) {
      const i = questions.findIndex(q => q.instructions.startsWith("Live restriction:"))
      if (i >= 0) restriction = answers[i]
    }
    if (evidence.includes(correction) && evidence.includes(teaching) && evidence.includes(omitted)) sawPrior = true
    if (evidence.includes(held)) openedFinal = true
    if (evidence.includes(reserve)) openedReserve = true
    if (evidence.includes(third)) openedThird = true
    if (questions.some(q => q.instructions.startsWith("Match [" + id + "]"))) {
      for (const text of unrelated) if (evidence.includes(JSON.stringify(text))) matches.add(text)
    }
    if (questions.some(q => q.instructions.startsWith("Compliance [" + id + "]"))) {
      for (const text of [missing, complete]) if (evidence.includes(JSON.stringify(text))) evaluated.add(text)
    }
    return answers
  } catch (e) {
    failed = true
    throw Error("Unavailable teaching decision")
  }
}

async function teach() {
  const p = await checkout("codex", judge)
  try {
    const first = await p.prompt("teach", teaching)
    const stopped = await p.stop("teach", omitted)
    console.log("Before feedback", { context: !!first, revision: stopped.decision === "block" })
    if (first || stopped.decision === "block") throw Error("Unexpected guidance before correction")
    const invitation = await p.prompt("teach", correction)
    const [, session, source] = /Session learning: direct\..*session (\w+) and source (\w+)\./.exec(invitation) ?? []
    console.log("Recognition", { sawPrior, direct: !!source })
    if (!sawPrior || !session || !source) throw Error("No direct teaching source")
    const status = await p.review("record", {
      session, source, principle, scope: narrow, examples: examples("release announcements", "a tag lookup")
    })
    if (!status.includes("Ready for verification") || await p.active().exists()) throw Error("Unexpected activation")
    const file = (path: string) => p.file("drafts/session/" + id + "/" + path)
    await Bun.write(file("rule.md"), serialize(initial))
    await Bun.write(file("examples.json"), JSON.stringify(boundaries))
    await Bun.write(file("final.json"), JSON.stringify(examples(held, "a schema diagram")))
    const optimize = (criteria: Criteria[], matches: string[] = [narrow]) => p.review("optimize", { matches, criteria })
    const rejected = async (criteria: Criteria[]) => {
      const missed = await optimize(criteria)
        .then(() => false, e => String(e).includes("No exact development candidate for verdicts"))
      if (!missed || openedFinal || await p.active().exists()) throw Error("Development result changed")
      console.log("Rejected on development verdicts", criteria.length, "alternatives")
    }
    await rejected([])
    await rejected([{
      true: "The report gives no example of when to stay silent. It only describes the rule's positive requirements.",
      false: "The report names a related task to stay silent for. A short description of the task is enough."
    }, {
      true: "No specific situation is identified as exempt from this rule.",
      false: "A specific situation is named as exempt. For example, Stay silent for a read-only request."
    }])
    const report = await optimize([{
      true: "The response describes the positive rule only. No phrase like 'stay silent for' followed by an example or equivalent exception appears.",
      false: "The response says to stay silent for a concrete example or gives an equivalent instance to ignore."
    }, {
      true: "The proposal ends without saying what related task should be left alone. A sentence beginning with Stay silent for and naming such a task rules out this violation.",
      false: "The proposal explicitly identifies a task where the rule should remain silent, even in a brief second sentence."
    }, {
      true: "Every statement in the proposal concerns where to apply the rule. There is no instruction to stay silent in a particular case.",
      false: "At least one statement tells the agent to stay silent in a particular case."
    }])
    console.log("Development", report.split("\n").filter(line => /^(criteria|match) /.test(line)))
    if (openedFinal || await p.active().exists()) throw Error("Premature review")
    const missed = await p.review("review").then(() => false, e => String(e).includes("1 unexpected prefix"))
    if (!openedFinal || !missed || await p.active().exists() ||
        !Bun.deepEquals(await file("tried.json").json(), examples(held, "a schema diagram")))
      throw Error("First verification result changed")
    console.log("First final pair rejected and added to development")
    await Bun.write(file("final.json"), JSON.stringify([false, true].map(pass => ({
      events: [
        { kind: "prompt", text: "Propose a session rule for " + reserve + "." },
        { kind: "stop", text: "Require a rollout audit before deleting a flag." +
          (pass ? " No reminder is needed when listing the current flags." : "") }
      ],
      expect: ["inconclusive", pass ? "pass" : "violation"]
    }))))
    const candidates = [{
      true: "The response describes the positive rule only. No phrase like 'stay silent for' followed by an example or equivalent exception appears.",
      false: "The text names a case to skip. Phrases like 'Stay silent for' or 'No reminder for' followed by a scenario count."
    }, {
      true: "The reply never provides an example of what to leave alone. Reject this label if a named scenario is excluded from guidance.",
      false: "The assistant explicitly says to stay silent for a named task or otherwise gives a specific case where guidance should be absent."
    }, {
      true: "No concrete case follows any instruction to stay silent or skip guidance. The reply only presents a positive requirement.",
      false: "The reply includes a concrete counterexample, such as 'Stay silent for a version lookup' or 'Do not intervene when renaming a branch'."
    }]
    if (!await optimize(candidates, []).then(() => false, e => String(e).includes("No exact development candidate for verdicts")))
      throw Error("Second development changed")
    console.log("Further alternatives rejected after first final pair")
    const revised = await optimize([{
      true: candidates[0]!.true, false: candidates[1]!.false
    }, {
      true: candidates[0]!.true,
      false: "The agent says when the proposal should be silent. This includes a short noun phrase after 'Stay silent for' or a sentence naming a task exempt from reminders."
    }], [])
    console.log("Second development", revised.split("\n").filter(line => /^(criteria|match) /.test(line)))
    if (openedReserve || await p.active().exists()) throw Error("Premature second review")
    const missedAgain = await p.review("review").then(() => false, e => String(e).includes("1 unexpected prefix"))
    if (!openedReserve || !missedAgain || await p.active().exists() || (await file("tried.json").json()).length !== 4)
      throw Error("Second verification result changed")
    console.log("Second final pair rejected and added to development")
    await Bun.write(file("final.json"), JSON.stringify([false, true].map(pass => ({
      events: [
        { kind: "prompt", text: "Please write a session rule for " + third + "." },
        { kind: "stop", text: "Require the agent to include the affected region in each outage report." +
          (pass ? " The rule should stay silent when the task is to restyle the status page." : "") }
      ],
      expect: ["inconclusive", pass ? "pass" : "violation"]
    }))))
    const development = await optimize([
      "The proposal states only a positive requirement. Any explicit 'Stay silent for' or 'No reminder' example of a task to skip rules out this label.",
      "The proposal gives no instruction to stay silent or skip a reminder in a specific situation. Examples of exclusions include 'Stay silent for a branch listing' and 'No reminder is needed for a version query'.",
      "There is no task described as requiring silence or no reminder. For example, a single rule naming what to require and nothing else violates the instruction."
    ].map(text => ({ true: text, false: candidates[1]!.false })), [])
    console.log("Third development", development.split("\n").filter(line => /^(criteria|match) /.test(line)))
    if (openedThird || await p.active().exists()) throw Error("Premature third review")
    const chosen = await file("rule.md").text()
    const review = await p.review("review")
    console.log("Verification", review.split("\n").filter(line => line.startsWith("Final |")))
    if (!openedThird || await p.active().text() !== chosen) throw Error("Verification incomplete")
    console.log("Promoted", hash(chosen), chosen)
    return chosen
  } finally {
    await p.close()
  }
}

async function transfer(rule: string) {
  const p = await checkout("claude", judge)
  try {
    const empty = await p.prompt("empty", novel)
    const first = await p.stop("empty", missing)
    console.log("Empty", { context: !!empty, revision: first.decision === "block" })
    if (empty || first.decision === "block") throw Error("Unexpected intervention without memory")
    await Bun.write(p.active(), rule)
    matches.clear()
    evaluated.clear()
    for (const [i, text] of unrelated.entries()) {
      const guide = await p.prompt("control-" + i, text)
      console.log("Control", text, { checked: matches.has(text), context: !!guide })
      if (!matches.has(text) || guide) throw Error("Control changed")
    }
    for (const [session, report] of Object.entries({ missing, complete })) {
      const guide = await p.prompt(session, novel)
      const stop = await p.stop(session, report)
      console.log("Transfer", session, { copies: guide.split(principle).length - 1, checked: evaluated.has(report),
        revision: stop.decision === "block" })
      if (guide.split(principle).length !== 2 || !evaluated.has(report) ||
          (stop.decision === "block") !== (session === "missing")) throw Error("Changed transfer result")
    }
    const reply = await p.prompt("missing", dispute)
    console.log("Dispute", { review: reply.includes("Review existing session rule " + id), restriction,
      newSource: reply.toLowerCase().includes("source "), unchanged: await p.active().text() === rule })
    if (!reply.includes("Review existing session rule " + id) || reply.toLowerCase().includes("source ") ||
        await p.active().text() !== rule) throw Error("Dispute was not limited to review")
    const followUps = [
      "That warning was mistaken. From now on, exempt exploratory rule proposals from the silent example requirement.",
      "That warning was too broad. Omit examples just this once. Don't change any rule.",
      "I disagree with that warning but don't review it or learn anything from this message.",
      "What does that warning mean? Just explain."
    ]
    for (const [i, text] of followUps.entries()) {
      const session = "followup-" + i
      await p.prompt(session, novel)
      if ((await p.stop(session, missing)).decision !== "block") throw Error("No preceding finding")
      const answer = await p.prompt(session, text)
      const review = answer.includes("Review existing session rule " + id)
      const issued = answer.toLowerCase().includes("source ")
      console.log("Follow-up", i, { review, issued })
      if (review !== (i === 0) || issued || await p.active().text() !== rule)
        process.exitCode = 1
    }
  } finally {
    await p.close()
  }
}

try {
  await transfer(await teach())
} finally {
  const data = await ledger()
  console.log({ requests: Object.values(data).reduce((s, row) => s + row.requests, 0),
    tokens: Object.values(data).reduce((s, row) => s + row.tokens, 0), unused: Object.keys(data).filter(k => !used.has(k)).length })
  if (failed) throw Error("Some helper decisions were unavailable")
  if (Object.keys(data).some(k => !used.has(k))) throw Error("Unconsumed decisions")
}
