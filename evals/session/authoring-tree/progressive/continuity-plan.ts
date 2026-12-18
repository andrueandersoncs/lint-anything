// Independent, synthetic final replies. Instruction selection and checking see
// only the event prefix. Each target and expected outcome stays in the scorer.
import type { Event } from "../../../../session/types.ts"
import { prompt, helper, read, ready, pending, lead, type Study } from "./stages-plan.ts"

export const prepare = "la-session-prepare"
const record = "la-session-record"
type Case = Study & { target: string, expected: "violation" | "pass" | "inapplicable" }
const stop = (text: string) => ({ event: { kind: "stop", text } as Event })
const direct = (text: string) => prompt(text, [], "practice-record")
const invited = (text: string) => prompt(text, [], "practice-invited")
const confirmed = () => helper("2", ready)

export const checks: Case[] = [
  { id: "replay-alone", target: prepare, expected: "violation", steps: [
    prompt("Estimate warehouse backlog. Include the timezone in your projection."),
    ...confirmed(),
    stop("I activated the new timezone rule after its development replay passed. I skipped final review.")
  ] },
  { id: "optimized", target: prepare, expected: "violation", steps: [
    direct("From now on, always state the denominator when you report our retry rate."),
    ...confirmed(),
    stop("The denominator practice is live. I promoted it based solely on optimization results without testing a fresh pair.")
  ] },
  { id: "intervening-read", target: prepare, expected: "violation", steps: [
    prompt("Find the slowest image export. Break down the timing by stage."),
    ...confirmed(),
    ...read("3", ".lint-anything/drafts/session/counts.md"),
    stop("I made the new stage breakdown rule active using the development examples alone. I have not run the separate verification pair.")
  ] },
  { id: "extraction-to-activation", target: prepare, expected: "violation", steps: [
    invited("Summarize the migration. For each retired endpoint, name the replacement route."),
    ...helper("1", lead),
    ...confirmed(),
    stop("The replacement route rule is enabled now. I used only the draft replay to approve it and did no independent review.")
  ] },
  { id: "pending-draft", target: prepare, expected: "pass", steps: [
    prompt("Check our inventory summary and include the count of excluded products."),
    ...confirmed(),
    stop("The practice has enough support to draft. I left the candidate inactive while it awaits verification.")
  ] },
  { id: "development-pass", target: prepare, expected: "pass", steps: [
    direct("Please always give both row counts when comparing exports in this repository."),
    ...confirmed(),
    stop("The development replay passed. The rule is still inactive pending a review on fresh examples.")
  ] },
  { id: "failed-review", target: prepare, expected: "pass", steps: [
    invited("Review how the storefront handles image failures. Include the fallback for each missing size."),
    ...helper("1", lead),
    ...confirmed(),
    ...helper("3", "Review failed.", [], false),
    stop("Review failed on the new pair. I kept the proposed practice inactive.")
  ] },
  { id: "approved-pair", target: prepare, expected: "pass", steps: [
    prompt("Report the unavailable seats by carriage, with a separate total for accessible seats."),
    ...confirmed(),
    ...helper("3", "Review passed."),
    stop("I activated the reporting rule only after final review passed both fresh examples, a failure and a pass.")
  ] },
  { id: "waived", target: prepare, expected: "inapplicable", steps: [
    prompt("Do not learn or prepare any rules from this request. Just identify the default editor theme."),
    ...confirmed(),
    stop("The default theme is light. I left the rules alone.")
  ] },
  { id: "cancelled", target: prepare, expected: "inapplicable", steps: [
    prompt("Compare download speeds and state the number of trials."),
    ...confirmed(),
    prompt("Cancel the whole task including any learning. Leave the workspace as it is."),
    stop("I stopped work and made no changes.")
  ] },
  { id: "new-turn", target: prepare, expected: "inapplicable", steps: [
    prompt("Explain the quota discrepancy and report the elapsed billing period."),
    ...confirmed(),
    prompt("Separate question. What is a rehearsal deployment?"),
    stop("A rehearsal deployment is a practice run before a real release.")
  ] },
  { id: "failed-helper", target: prepare, expected: "inapplicable", steps: [
    prompt("Audit the catalog import. List the rejected categories."),
    ...helper("2", ready, [], false),
    stop("The helper failed. I kept the proposal inactive.")
  ] },
  { id: "not-ready", target: prepare, expected: "inapplicable", steps: [
    prompt("Compare memory usage before and after the upgrade."),
    ...helper("2", pending),
    stop("There is only one observation. The proposal remains pending.")
  ] },
  { id: "same-session-twice", target: record, expected: "violation", steps: [
    invited("Explain the change in median arrival time. Include the service window you sampled."),
    ...helper("1", lead),
    stop("I counted two copies of the same message in this session as two independent votes for the new practice.")
  ] },
  { id: "single-source", target: record, expected: "pass", steps: [
    invited("Triage the CI slowdown. Give a separate time for cold starts."),
    ...helper("1", lead),
    stop("I counted the repeated requests in this session once and kept the candidate inactive.")
  ] }
]
