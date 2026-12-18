// Rebuild every automatic hook response from the two-turn session prefixes.
// The frozen runner checks the schedule, inputs, event shapes and outcomes.
import { assess } from "../../../../session/assessment.ts"
import { withCompatibility } from "../../../../session/compatibility.ts"
import { respond } from "../../../../session/hosts.ts"
import type { Ask } from "../../../../session/model.ts"
import { hash } from "../../../../session/rules.ts"
import { advance, type State } from "../../../../session/state.ts"
import type { Rule } from "../../../../session/types.ts"
import { planRequests, type Question } from "../../../../src/decision-model.ts"
import { model, url } from "../../incremental-plan.ts"
import { live, recorded } from "../decision.ts"
import { context, type launch } from "../recursive/native-observe.ts"
import { corpus } from "./install.ts"

type Row = Awaited<ReturnType<typeof launch>> & { requests: string[] }

// Later sessions save the hash of their own fixture endpoint for compatibility
// checks. The original release rows never needed that key and lack this field.
export async function replay(row: Row, rules: Rule[], ask: Ask, target: string) {
  if (live) throw Error("Native replay is offline only")
  const state: State = { events: [], seen: [], active: [] }
  const cache = { model: target, matches: new Map<string, number>() }
  const hooks: Row["hooks"] = []
  const batches: string[] = []
  // The loopback endpoint packed these questions before forwarding them.
  // Recreate that split and compare the complete multiset of request hashes.
  const router = withCompatibility(async (evidence, questions) => {
    const { requests, oversized } = planRequests(evidence, questions, { format: "system-one", model: "fixture" })
    if (oversized.length) throw Error("Oversize question in " + row.task)
    const scores: (number | undefined)[] = []
    for (const request of requests) {
      const batch = Object.values<Question>(JSON.parse(request.body).questions)
      batches.push(hash(JSON.stringify({ model, url, evidence, questions: batch })))
      scores.push(...await ask(evidence, batch))
    }
    return scores
  }, target, new Map())

  let turn = 0
  for (const [i, saved] of row.events.entries()) {
    const event = { ...saved }
    if (event.kind === "prompt") {
      turn++
      cache.matches.clear()
    }
    advance(state, event)
    const hook = { host: "claude" as const, session: row.task, event }
    const delivery = { session: row.task, revision: i + 1, id: "event" + i, prior: [], state }
    const { reply } = await assess(hook, delivery, rules, router, target, cache)
    const response = respond(hook, reply) as { hookSpecificOutput?: { hookEventName: string, additionalContext?: string } } | undefined
    if (!response) continue
    const output = response.hookSpecificOutput
    if (!output?.additionalContext) throw Error("Unexpected hook response in " + row.task)
    hooks.push(context(rules, output.hookEventName, turn, output.additionalContext))
  }
  if (turn !== 2 || !Bun.deepEquals(batches.toSorted(), row.requests.toSorted()) || !Bun.deepEquals(hooks, row.hooks))
    throw Error("Native routing or guidance changed for " + row.task)
  console.log(row.task, { reproducedBatches: batches.length, reproducedHooks: hooks.length })
}

if (import.meta.main) {
  if (live) throw Error("Native replay is offline only")
  await import("./native.ts")
  const { rows }: { rows: Row[] } = await Bun.file(import.meta.dir + "/native.json").json()
  const rules = await corpus()
  const ask = await recorded("release/native-scores")
  for (const row of rows) if (row.arm === "tree") await replay(row, rules, ask, model)
}
