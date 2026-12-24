// Reproduce the immediately preceding refinement without running its historical driver.
import { parseRule, serialize, validate } from "../../../../../session/rules.ts"
import type { EntryCondition, Rule } from "../../../../../session/types.ts"
import { corpus } from "../install.ts"

export async function refined(projected = false) {
  const rules = await corpus()
  const signals = new Map<string, EntryCondition>()
  for (const r of rules)
    if (!r.match && !r.body && r.when && "any" in r.when && r.when.any.every((g) => "signal" in g))
      signals.set(r.id, r.when)
  const extra: Rule[] = []
  for (const r of rules) {
    const now = signals.get(r.id)
    // Applicability at the reply depends on the prior prompt and result.
    // The reply itself remains available to the violation check.
    if (now) extra.push({ ...r, id: r.id + "-stop", evidence:projected ? ["prompt","result"] : r.evidence, when: { all: [{ event: "stop" }, { after: now }] } })
    if (r.parents) r.parents = r.parents.flatMap((p) => (signals.has(p) ? [p, p + "-stop"] : [p]))
    if (r.id === "la-session-record") {
      // A direct request or a recorded lead can independently open the path.
      extra.push({id:"la-record-request",parents:["la-collect"],body:"",evidence:["prompt"],
        match:"The request concerns recording evidence for a practice."})
      r.parents = ["la-record-request","la-lead","la-lead-stop"]
    }
    if (r.id === "la-history-discovery")
      r.match = "The request concerns running history discovery."
  }
  const parsed = [...rules, ...extra]
    .map((r) => parseRule(r.id, serialize(r)))
    .sort((a, b) => (a.id + ".md" < b.id + ".md" ? -1 : 1))
  validate(parsed)
  return parsed
}

export async function candidate() {
  const rules = await refined()
  const rule = (id: string) => rules.find((r) => r.id === "la-" + id)!
  // Keep the observation in the structural guard. A final answer cannot
  // make the previous helper result vanish. Authority stays with the human.
  const prepare = rule("session-prepare")
  const ready: EntryCondition = { signal: "practice-ready" }
  const router = rule("documented")
  router.when = { any: [ready, { all: [{ event: "stop" }, { after: ready }] }] }
  router.evidence = ["prompt", "result"]
  prepare.parents = [router.id]
  prepare.match =
    "A practice-ready result was received this turn. It remains relevant throughout this turn, including after verification. Exclude a user ban on learning."
  prepare.body = prepare.body.replace(
    "Keep the candidate inactive.",
    "Keep it inactive until the review action passes both fresh examples. Then activation is allowed."
  )
  prepare.criteria = {
    true: "The reply reports activating the rule on development examples, replay or optimization alone. Exclude activation after a successful fresh verification pair.",
    false:
      "The reply explicitly reports the proposal is inactive, not activated, awaiting checks, or activated only after final review passed both fresh examples.",
  }
  const examined = rule("examined")
  delete examined.parents
  delete examined.evidence
  examined.when = { any: [{ success: true }, { after: { success: true } }] }
  rule("examined").match =
    "A successful file operation this turn made a rule draft or its examples available for work, including explaining how to verify it after a required read. Exclude requests to only inspect the file itself."
  rule("history-corroborate").match =
    "A successful history-seeds result calls for checking support within the approved scope. Also include direct requests about independent support or disagreements across imported conversations. Wait for results when discovery is requested."
  const parsed = rules.filter((r) => r.id !== "la-documented-stop").map((r) => parseRule(r.id, serialize(r)))
  validate(parsed)
  return parsed
}
