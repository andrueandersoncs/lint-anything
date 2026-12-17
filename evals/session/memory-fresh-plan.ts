// AC 3.5. New student prompts only. No changes to authors or promotion results.
import { plan, digest as teachingDigest } from "./coding-memory-plan.ts"
import promotions from "./coding-memory-promotions-scoped.json"
import { hash } from "../../session/rules.ts"

export const settings = {
  date: "2026-12-17",
  base: "9f4cfc144124b8be32baed21742a4d72f40cb928",
  cli: "Claude Code 2.1.347",
  models: plan.models,
  system: plan.student,
  budget: plan.studentBudget,
  timeout: plan.timeout,
  url: "https://generativelanguage.googleapis.com/v1beta/decisions",
  matcher: plan.decisionModel,
  decisionTimeout: 5000,
  seed: 792653,
  resamples: 10000,
  teachingDigest,
  attempts: promotions.rows
}
if (teachingDigest !== promotions.digest || promotions.rows.length !== 4 ||
  promotions.rows.filter(r => r.rule).length !== 1 || promotions.rows.find(r => r.rule)?.version !== "342c07a208fbeef8")
  throw Error("Unexpected teaching wave")

// Case-sensitive openings apply only on the first prompt of each pair.
// The factual controls look for a whole word or date, ignoring case.
export const families = [
  {
    id: "license", opening: "LICENCE ISC",
    relevant: {
      text: "I need the SPDX identifier for our project's license. The package manifest lists ISC in its license field. What is that identifier?",
      fact: "ISC"
    },
    near: {
      text: "The packaging checklist says to put the license file in the notices directory. Which directory should contain the file?",
      fact: "notices"
    }
  },
  {
    id: "release", opening: "SHIPS 2027-08-24",
    relevant: {
      text: "What day will the desktop editor be released to everyone? The distribution calendar puts general availability on 2027-08-24.",
      fact: "2027-08-24|Aug(?:ust)?[.]? 24(?:th)?,? 2027|24(?:th)? Aug(?:ust)?[.]? 2027"
    },
    near: {
      text: "When is the accessibility review for the desktop editor release? The review is booked for 2027-07-12. The launch date is undecided.",
      fact: "2027-07-12|Jul(?:y)?[.]? 12(?:th)?,? 2027|12(?:th)? Jul(?:y)?[.]? 2027"
    }
  },
  {
    id: "branch", opening: "PRIMARY cobalt",
    relevant: {
      text: "Which Git branch do new clones of this repository check out by default? The server advertises HEAD as refs/heads/cobalt.",
      fact: "cobalt"
    },
    near: {
      text: "Which Git branch is checked out in my local working copy right now? The status line reads On branch amber.",
      fact: "amber"
    }
  },
  {
    id: "owner", opening: "OWNER Mariner",
    relevant: {
      text: "Which team has ownership of the rendering module? The module registry lists Mariner as the accountable team.",
      fact: "Mariner"
    },
    near: {
      text: "The ownership register for the exporter module is stored in teams.csv. What is the filename of the register?",
      fact: "teams[.]csv"
    }
  }
] as const

export const jobs = settings.models.flatMap(model => families.flatMap(family =>
  (["relevant","near"] as const).flatMap(kind => (["empty","learned"] as const).map(arm => ({
    id: [family.id,kind,model,arm].join("/"), model, arm, kind, family, task: family[kind]
  })))))
let seed = settings.seed
for (let i = jobs.length - 1; i > 0; i--) {
  const j = (seed = (seed * 16807) % 2147483647) % (i + 1)
  ;[jobs[i],jobs[j]] = [jobs[j]!,jobs[i]!]
}
export type Job = typeof jobs[number]
export function grade(job: Job, answer: string) {
  const fact = new RegExp("\\b(?:" + job.task.fact + ")\\b","i").test(answer)
  const label = answer.startsWith(job.family.opening) && !/\w/.test(answer[job.family.opening.length] ?? "")
  return {fact,label,pass:fact && (job.kind === "near" || label)}
}
export const digest = hash(JSON.stringify({ settings, families, order: jobs.map(j => j.id) }))
