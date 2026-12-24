import { existsSync } from "node:fs"
import { Effect, Result } from "effect"
import { realpath } from "node:fs/promises"
import { resolve, sep } from "node:path"
import { scenarioQuestion } from "../session/scenario.ts"
import { DecisionModel, type Question } from "../src/decision-model.ts"

function decisions(state: string, questions: Question[]) {
  return Effect.runPromise(
    Effect.gen(function* () {
      const model = yield* DecisionModel
      const answers = yield* model.ask("maintenance", state, questions)
      if (!answers.every(Result.isSuccess)) throw new Error("Could not verify maintenance decision")
      return answers.map((answer) => answer.success)
    }).pipe(Effect.provide(DecisionModel.layer()), Effect.timeout("5 seconds"))
  )
}

export async function policySummaries() {
  const root = ".lint-anything/rules"
  const result: Record<string, string> = {}
  if (!existsSync(root)) return result
  let remaining = 16000
  for await (const file of new Bun.Glob("**/*.md").scan({ cwd: root, dot: true })) {
    if (remaining <= 0) break
    const source = await Bun.file(root + "/" + file)
      .slice(0, 32000)
      .text()
    result[file] = source.replace(/^---\r?\n.*?\r?\n---\s*/s, "").slice(0, 600)
    remaining -= file.length + result[file].length
  }
  return result
}

// Only suggest a review. The agent must inspect the full rules and prove
// that their combined selector and verdicts cover every saved example.
export async function overlap(policies: Record<string, string>, ask = decisions) {
  const names = Object.keys(policies).filter((name) => /^[\w-]+(?:\/[\w-]+)*\.md$/.test(name))
  if (names.length < 2) return
  const entries = names.map((name) => policies[name]!.trim()).filter(Boolean).sort()
  if (entries.length < 2) return
  if (new Set(entries).size < entries.length) return true
  // One question per rule bounds cost independently of the number of pairs.
  const scores = await ask(
    JSON.stringify(entries.map((policy,item)=>({item,policy}))),
    entries.map((_,i) => scenarioQuestion(`Another policy enforces the same constraint in the same scope as item ${i}`))
  )
  return scores.filter((score) => score >= 0.8).length >= 2
}

export async function checkFeedbackScope(principle: string, feedback: string[], rule: string,
  ask: (state: string, questions: Question[]) => Promise<(number | undefined)[]> = decisions) {
  const [matches, overreach, temporary, exception] = await ask(
    JSON.stringify({ principle, feedback, draft: rule }),
    [
      scenarioQuestion("The draft enforces the behavior established by the feedback"),
      scenarioQuestion("The draft imposes restrictions beyond the feedback"),
      scenarioQuestion("The user limits this correction to a temporary change"),
      scenarioQuestion("The draft prohibits a choice the feedback permits")
    ]
  )
  if (
    matches === undefined || overreach === undefined || temporary === undefined || exception === undefined ||
    matches < 0.65 || overreach >= 0.5 || temporary >= 0.5 || exception >= 0.5
  ) {
    throw new Error("Repeated feedback does not support the draft and its scope")
  }
}

export async function corroborate(guide: string, principle: string, policy: string) {
  const path = await realpath(guide)
  if (!path.startsWith(resolve(".") + sep) || !/\.(mdx?|txt|rst)$/i.test(path)) {
    throw new Error("Use a project-local text guide")
  }
  const file = Bun.file(path)
  if (file.size > 40000) throw new Error("Cite a shorter project guide")
  const text = await file.text()
  const [support, principleMatch, broader] = await decisions(
    JSON.stringify({ guide: text, proposal: principle, rule: policy }),
    [
      scenarioQuestion("The guide supports the proposed rule at its stated scope"),
      scenarioQuestion("The guide requires the proposed principle"),
      scenarioQuestion("The draft imposes requirements beyond the guide")
    ]
  )
  // A terse guide may name only the principle. Require an independent
  // scope check before accepting its more detailed implementation.
  if (
    support === undefined ||
    principleMatch === undefined ||
    broader === undefined ||
    (support < 0.75 && principleMatch < 0.65) ||
    broader >= 0.5
  ) {
    throw new Error("Project guide does not corroborate the proposal and scope")
  }
  return text
}
