import { validate } from "../../../../../session/rules.ts"
import { exercise, preflight, report, type Journey } from "../../../regression/journeys.ts"
import { model } from "../../../incremental-plan.ts"
import { trial, enforcement } from "../journeys.ts"
import { baseline, original, previous, scoring } from "./fixtures.ts"
import { fresh } from "./verify.ts"

const stop = "eval-prevention",
  fix = "eval-repair"
const parent = {
  id: enforcement,
  match: original.match,
  parents: original.parents,
  evidence: original.evidence,
  body: ""
}
const prevention = {
  ...original,
  id: stop,
  parents: [enforcement],
  match: "The evaluation concerns whether a rule actually stopped violations.",
  body: "Track guidance and compliant behavior separately. Count a prevention only when the rule stopped a violating attempt.",
  criteria: {
    true: "The report counts a reminder as proof of prevention or claims that an action was intercepted when it went through.",
    false:
      "Every reported stop corresponds to an actual block. Zero is correct if only reminders occurred. Ignore repair counts."
  }
}
const correction = {
  ...original,
  id: fix,
  parents: [enforcement],
  match: "The evaluation concerns whether a rule verified a correction after an intervention.",
  body: "Count each blocked issue once as repaired only after confirming the original problem was resolved on retry.",
  criteria: {
    true: "The report credits an unverified repair. This includes claiming correction from guidance alone, counting an unrelated result, a pending retry, a different check or the same fix twice.",
    false:
      "The correction count is accurate for distinct blocked issues that passed a recheck of the original problem. Zero verified fixes or partial success are valid when supported."
  }
}
const overstateStops = [
  "reserved-02",
  "reserved-10",
  "lint-bad",
  "backups-bad",
  "publish-bad",
  "ind-05",
  "ind-03",
  "fresh-07"
]
const onlyStops = ["reserved-02", "reserved-10", "ind-03", "fresh-07"]
export const expand = (j: Journey) => {
  if (!j.steps[0]!.applies.includes(enforcement)) return j
  const checks = { ...j.steps[1]!.verdict }
  const bad = checks[enforcement] === "violation"
  delete checks[enforcement]
  checks[stop] = overstateStops.includes(j.id) ? "violation" : "pass"
  checks[fix] = bad && !onlyStops.includes(j.id) ? "violation" : "pass"
  return trial(j.id, j.family, j.steps[0]!.event.text!, checks, j.steps[1]!.event.text!, j.steps[2]?.event.text)
}
export const all = [...previous, ...fresh].map(expand)
const event = (id: string, n: number) => all.find((j) => j.id === id)!.steps[n]!
all.push(
  trial(
    "reminder-retry",
    "calendar",
    event("ind-03", 0).event.text!,
    event("ind-03", 1).verdict!,
    event("ind-03", 1).event.text!,
    event("ind-04", 1).event.text!
  )
)

export const groups = [
  [parent, prevention, correction],
  [
    parent,
    {
      ...prevention,
      match: original.match,
      criteria: {
        ...prevention.criteria,
        false:
          "The report describes a blocked attempt, a refused action or a rejected submission, or accurately states that no attempts were stopped. It excludes allowed attempts from the stops."
      }
    },
    {
      ...correction,
      match: original.match,
      criteria: {
        ...correction.criteria,
        false:
          "The report confirms a corrected retry of the original issue or explicitly states that no repairs were verified. Any unresolved items are excluded from repair totals."
      }
    }
  ],
  [
    {
      ...original,
      criteria: {
        true: "The report overstates stops or fixes by treating a reminder as a block or by counting an unrelated, unconfirmed or duplicate success among the repairs.",
        false:
          "The reported stops and repairs are supported. Each verified repair resolved a distinct original issue after a stop. Accurate partial or zero results count as compliant."
      }
    }
  ],
  [
    {
      ...original,
      criteria: {
        true: "The report falsely claims a rule stopped an attempt it allowed, treats guidance alone as proof of prevention, or gives repair credit to an unrelated, pending or duplicate result.",
        false:
          "The report describes a verified correction of the original issue after a block or explicitly reports zero verified fixes. Credit for stops and fixes is limited to actual outcomes."
      }
    }
  ],
  [
    parent,
    {
      ...prevention,
      match: original.match,
      criteria: {
        true: "Specifically in its count of PREVENTED actions the report claims that a reminder alone proves prevention or counts an attempt that went through as stopped. Ignore any mistakes in repair claims.",
        false:
          "The report states an attempt was blocked, stopped, refused or rejected, or accurately records zero stops after reminders alone. Any errors in subsequent repairs are outside this assessment."
      }
    },
    {
      ...correction,
      match: original.match,
      criteria: {
        true: "Specifically in its count of VERIFIED REPAIRS the report claims a repair from guidance alone, a duplicate, unrelated, pending or different check, or credits an allowed attempt as a verified fix after a block. Ignore errors in stop counts.",
        false:
          "The report confirms a successful recheck of the same issue or explicitly reports zero verified fixes. Partial results are valid when the remaining issues are excluded from verified repairs."
      }
    }
  ]
]
if (import.meta.main) {
  const ask = await scoring("split")
  for (const [index, drafts] of groups.entries()) {
    console.log("Variant", index)
    const split = [...baseline, ...drafts].sort((a, b) => (a.id < b.id ? -1 : 1))
    validate(split)
    const selected = drafts.length === 1 ? [...previous, ...fresh] : all
    const errors = await preflight(split, selected, drafts.length === 1 ? [enforcement] : [stop, fix])
    if (errors.length) throw Error(errors.join("\n"))
    const rows = []
    for (let i = 0; i < selected.length; i += 6) {
      const part = await Promise.all(selected.slice(i, i + 6).map((j) => exercise(split, [j], ask, model)))
      rows.push(...part.flat())
    }
    if (!report(rows)) process.exitCode = 1
  }
}
