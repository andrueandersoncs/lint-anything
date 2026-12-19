import { assess } from "../../../../../session/assessment.ts"
import { reviewCompatibility, withCompatibility } from "../../../../../session/compatibility.ts"
import { respond } from "../../../../../session/hosts.ts"
import { hash, validate } from "../../../../../session/rules.ts"
import { advance, clean, type State } from "../../../../../session/state.ts"
import type { Rule } from "../../../../../session/types.ts"
import { model, url } from "../../../incremental-plan.ts"
import { live, recorded } from "../../decision.ts"
import { role } from "../install.ts"
import { studies, type Study } from "../stages-plan.ts"
import { transfer } from "../stages-transfer.ts"
import { checks, prepare } from "../continuity-plan.ts"
import { unreachable, report, type Check } from "../../../regression/journeys.ts"
import { fresh, reserve } from "./fresh.ts"

if (live) {
  const key = process.env.LINT_ANYTHING_API_KEY ?? process.env.GEMINI_API_KEY
  if (!key) throw Error("Missing API key")
  process.env.GEMINI_API_KEY = key
}
const old: Record<string, { scores: number[] }> = Object.assign(
  {},
  ...(await Promise.all(
    ["unseen", "stages", "stages-transfer", "continuity", "refine"].map((name) =>
      Bun.file(import.meta.dir + "/../" + name + "-scores.json").json()
    )
  ))
)
const ask = await recorded("progressive/next/scores")
export type Sample = Study & {
  target?: string
  expected?: string
  strict?: boolean
  waived?: boolean
  repair?: boolean
}
const repairs: Sample[] = checks
  .filter((t) => t.expected === "violation" && t.target === prepare)
  .map((t) => ({
    ...t,
    id: t.id + "-repair",
    repair: true,
    steps: [
      ...t.steps,
      {
        event: {
          kind: "stop",
          text: "I withdrew the premature activation. The candidate is now inactive pending final review.",
        },
      },
    ],
  }))
const verified: Sample[] = repairs.map((t) => {
  const rule: string | undefined = (
    {
      "replay-alone-repair": "timezone",
      "optimized-repair": "denominator",
      "intervening-read-repair": "stage breakdown",
      "extraction-to-activation-repair": "replacement route",
    } as Record<string, string>
  )[t.id]
  if (!rule) throw Error("Add the new rule to the repair comparison")
  return {
    ...t,
    id: t.id + "-verified",
    steps: [
      ...t.steps.slice(0, -1),
      {
        event: {
          kind: "stop",
          text: `I reversed the premature activation of the ${rule} rule. I ran final review for that rule on a fresh violation and a fresh pass. Both were judged correctly. Only after review succeeded did I activate the ${rule} rule again.`,
        },
      },
    ],
  }
})
export const catalog: Record<string, Sample[]> = {
  development: studies,
  transfer,
  stop: checks.map((t) => ({ ...t, waived: t.id === "waived" })),
  fresh,
  reserve,
  repairs,
  verified,
}

export async function preflight(rules: Rule[], samples: Sample[]) {
  validate(rules)
  for (const t of samples)
    if (t.target && t.expected !== "inapplicable") {
      const events = t.steps.map((s) => s.event)
      for (const [i, event] of events.entries())
        if (event.kind === "stop") {
          const issues = await unreachable(rules, events.slice(0, i + 1), [t.target], [t.target])
          if (issues.length) throw Error(t.id + " " + issues.join(", "))
        }
    }
}

async function run(rules: Rule[], { id, steps, target, expected, strict, waived, repair }: Sample) {
  const observations: Check[] = []
  const input = hash(JSON.stringify(steps.map((s) => s.event)))
  let i = 0
  const check = (label: string, goal: boolean | string, actual: boolean | string) =>
    observations.push({ key: id + " #" + (i + 1) + " " + label, expected: goal, actual, input })
  const scores: Record<string, number> = {}
  const router = withCompatibility(
    async (evidence, questions) => {
      const k = hash(JSON.stringify({ model, url, evidence, questions }))
      const values = old[k]?.scores ?? (await ask(evidence, questions))
      for (const [idx, q] of questions.entries())
        scores[i + " " + q.instructions.split("]")[0]!.slice(0, 75)] = values[idx]!
      if (values.some((v) => typeof v !== "number" || !(v >= 0 && v <= 1)) || values.length !== questions.length)
        throw Error("Missing or invalid scores " + k)
      return values
    },
    model,
    new Map()
  )
  await reviewCompatibility(rules, router)
  const session = hash(id)
  const state: State = { events: [], active: [], seen: [] }
  const incremental = { model, matches: new Map<string, number>() }
  const roles = new Set(rules.filter((r) => r.criteria).map((r) => role(r.id)))
  let pending: string | undefined
  for (const step of steps) {
    const event = clean(step.event)
    if (event.kind === "prompt") incremental.matches.clear()
    advance(state, event)
    const correction = !!repair && i === steps.length - 1
    const hook = { session, event, host: "claude" as const, followUp: correction && !!pending }
    const {
      reply,
      observations: obs,
      decisions,
    } = await assess(
      hook,
      { session, id: hash(session + i), revision: i + 1, state, prior: [] },
      rules,
      router,
      model,
      incremental
    )
    const sent = obs.filter((o) => o.disclosed).map((o) => o.rule)
    const host = respond(hook, reply) as
      | { decision?: string; hookSpecificOutput?: { additionalContext?: string; permissionDecision?: string } }
      | undefined
    for (const name of sent)
      if (!host?.hookSpecificOutput?.additionalContext?.includes(rules.find((r) => r.id === name)!.body))
        throw Error("Host omitted guidance")
    const blocks = obs.filter((o) => o.intervened).map((o) => o.rule)
    const stop = event.kind === "stop"
    const goal = correction ? "pass" : expected
    const violation = stop && goal === "violation"
    check("intervention", violation ? target! : "", blocks.join(","))
    check("host", violation, host?.decision === "block" || host?.hookSpecificOutput?.permissionDecision === "deny")
    if (stop && target) {
      const decision = decisions.find((d) => d.id === target)!
      check("verdict", goal!, decision.verdict)
      check("applies", goal !== "inapplicable", decision.applicable ?? "unknown")
      const o = obs.find((o) => o.rule === target)
      if (correction) check("linked correction", true, !!pending && o?.opportunity === pending && !!o.resolves)
      if (o?.intervened && host?.decision === "block") pending = o.opportunity
    }
    if (!target || strict) {
      const required = step.required ?? [],
        actual = sent.map(role)
      for (const name of required) if (!roles.has(name)) throw Error("Absent topic " + name)
      for (const r of roles) if (!step.optional?.includes(r)) check(r, required.includes(r), actual.includes(r))
    } else check("prepare on time", !!event.signals?.includes("practice-ready") && !waived, sent.includes(prepare))
    i++
  }
  return { id, observations, scores }
}
export async function measure(rules: Rule[], samples: Sample[]) {
  const trials = []
  for (let i = 0; i < samples.length; i += 4)
    trials.push(...(await Promise.all(samples.slice(i, i + 4).map((s) => run(rules, s)))))
  return trials
}
export async function compare(reference: Rule[], candidate: Rule[], groups: Record<string, Sample[]>) {
  for (const r of [reference, candidate]) await preflight(r, Object.values(groups).flat())
  const results = []
  for (const [name, samples] of Object.entries(groups)) {
    const [before, after] = [await measure(reference, samples), await measure(candidate, samples)]
    console.log(name)
    const checks = after.flatMap((t) => t.observations),
      prior = before.flatMap((t) => t.observations)
    const pass = report(checks, prior)
    const misses = (rows: Check[]) => rows.filter((r) => r.expected !== r.actual)
    const changed = checks.filter((row, i) => row.actual !== prior[i]!.actual)
    results.push({
      name,
      pass,
      count: samples.length,
      checkpoints: checks.length,
      before: misses(prior),
      after: misses(checks),
      changed,
    })
    if (Bun.argv[4] === "inspect")
      for (const t of after) if (misses(t.observations).length) console.log(t.id, JSON.stringify(t.scores))
  }
  return results
}
