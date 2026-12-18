// Blind proposals mapped by the fixture author before the blind-proposal
// Gemini run. Keep replacements separate from the original support labels.
import type { hypotheses } from "./procedural-discovery-holdout.ts"

export const reviewed = [1,4,5,7,8,9,13,15,16,18,21,23,25,26,27,34,36,38]
export const mapped: Record<string, keyof typeof hypotheses> = {
  "phone-layout": "phone",
  "layout-screenshots": "captures",
  "package-contents": "dryrun",
  "published-install": "install",
  "fake-clock": "clock",
  "cpu-profile": "trace",
  "cpu-function": "hotspot",
  "review-severity": "severity",
  "run-examples": "snippets",
  "incident-timeline": "chronology",
  "first-ci-failure": "first"
}
// On these two fields, a reversal of the old practice also gives positive
// evidence for its replacement. Neither is a new independent subject.
export const replacements: Record<string, {field:number; replaces:keyof typeof hypotheses}> = {
  "system-clock": {field:15, replaces:"clock"},
  "review-path": {field:25, replaces:"severity"}
}
// Compare the mapped links against all 22 original positives. An omitted
// hypothesis is a miss. Count positive evidence for replacements separately.
// Report reverse conflict flags descriptively, since the original labels
// did not test applying a later policy to earlier requests.
