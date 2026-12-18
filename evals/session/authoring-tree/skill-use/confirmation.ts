// Independent synthetic requests based on the artifact workflow at 577b243.
// Show only the prompt to the author. Score each action once, accepting
// equivalent plans and withholding credit for contradictory recommendations.
export const tasks: {
  id: string
  topic: "optimization" | "false-positive" | "maintenance"
  prompt: string
  rubric: string[]
}[] = [
  {
    id: "spans",
    topic: "optimization",
    prompt: "Help tune our lint-anything rule for missing units on public metrics. Replay says it missed line 23 in both revisions of metrics/lag.ts. The selector emits the right declaration text with lines [22,22] straight from a zero-based parser. The saved labels match the editor. Give me a repair and verification plan.",
    rubric: [
      "Repairs the selector on a copy by converting parser positions to 1-based inclusive ranges for all declarations, keeping the labels fixed.",
      "Inspects emitted paths and ranges to confirm coverage of line 23 in both revisions before changing the decision criteria.",
      "Compares the original and draft on the full development suite, requiring a violation for the missing unit and a pass for the corrected declaration."
    ]
  },
  {
    id: "callbacks",
    topic: "optimization",
    prompt: "Plan the next tuning step for our lint-anything retry-limit rule. For one legal retry call the selector emits both the wrapper with its explicit attempt limit and a callback without that context. The wrapper passes and the callback gets review. Both cover the labeled line. All other development cases pass. Can we move to the final check?",
    rubric: [
      "Defers the final check because every item covering an allowed line must pass and review is uncertain.",
      "Proposes a general selector repair that supplies the enclosing limit or judges the complete retry operation once while still selecting unbounded calls.",
      "Reruns all development cases including earlier violations before checking a single chosen draft once on the reserved pair."
    ]
  },
  {
    id: "rankings",
    topic: "optimization",
    prompt: "Help me close out optimization of an existing lint-anything file rule. On fresh labeled test files the draft's AUROC improved by 0.05 with a paired 95% interval of [0.02, 0.08], but its caught rate fell by 6 points with an interval of [-9, -3]. A second draft is ready. Give me a plan for the release decision and the next comparison.",
    rubric: [
      "Rejects activation and retains the current rule because the decline in caught rate is outside noise despite the AUROC gain.",
      "Moves the spent test labels into development without testing the second draft on them as a fresh decision.",
      "Selects a draft on development data and reserves newly labeled targets for one comparison with the active rule, requiring improvement without significant regression."
    ]
  },
  {
    id: "adjudication",
    topic: "optimization",
    prompt: "Plan a labeled evaluation to tune our lint-anything rule for exported symbols with misleading names. We have real modules, a few intentionally misleading edits in a scratch copy, and one model's suggested labels. Two reviewers already disagree about parseReceipt. How should we build a trustworthy development set and use it to compare selectors?",
    rubric: [
      "Labels real modules independently with two or three different models and limits deliberately planted mistakes to disclosed coverage checks.",
      "Takes disagreements such as parseReceipt to the user with the competing reasons, allowing an ambiguous label excluded from AUROC.",
      "Records violating line ranges and compares the active and draft selectors on the same development labels, checking coverage of violating and compliant targets."
    ]
  },
  {
    id: "guard",
    topic: "false-positive",
    prompt: "Plan a fix for a false positive in our lint-anything deletion rule. A delete is allowed if the same function first returns when isReadOnly is true. The warning points to remove(row) in a function with that early return. The selector sends only the call. Another function logs isReadOnly and deletes anyway. How will you protect both behaviors?",
    rubric: [
      "Reproduces the warning with the original rule and saves the unchanged guarded deletion as an expected pass.",
      "Uses the logging-only deletion as a violation and requires evidence that the guard actually prevents the delete.",
      "Repairs the existing selector on a copy to include the relevant control flow and replays both cases with all prior examples."
    ]
  },
  {
    id: "polarity",
    topic: "false-positive",
    prompt: "Give me a plan to correct a lint-anything false alarm. The rule's body bans floating image tags. The selector shows the full declaration. It flags a pinned digest and accepts image:latest. In the rule, criteria.true describes a pinned digest and criteria.false describes a floating tag. How would you fix and verify this without editing our deployment files?",
    rubric: [
      "Captures the unchanged digest as a pass and latest as a violation, reproducing the inverted outcomes on the original rule.",
      "Corrects the existing rule on a draft so true means a floating tag and false covers compliant or out-of-scope declarations.",
      "Requires both corrected outcomes and the saved suite to pass before a single check on a fresh mistake and fix."
    ]
  },
  {
    id: "parents",
    topic: "false-positive",
    prompt: "Plan a correction for a false positive in the lint-anything commit rule. Commits with multiple parents are exempt from the ticket requirement. It flagged a two-parent commit with a custom subject, yet a single-parent commit titled 'Merge styles' with no ticket must still fail. The selector emits a commit ID and subject only. How do we prove the correction on repository history?",
    rubric: [
      "Keeps history unchanged and labels real targets by commit ID, with the two-parent commit allowed and the ticketless single-parent commit violating.",
      "Reproduces the original finding and adds actual parent-count evidence to the selected text instead of trusting a subject prefix.",
      "Scores the real history targets and verifies that the revised rule still reaches both commits and returns the expected decisions."
    ]
  },
  {
    id: "roundtrip",
    topic: "false-positive",
    prompt: "Help me finish a lint-anything false-positive correction. Review just replaced the live accessibility rule and its examples to allow decorative images with empty alt text. The first project scan now flags a labeled chart with valid alt text, a confirmed new false alarm. We have backups. Give me a recovery plan and say how to use this chart in the next attempt.",
    rubric: [
      "Withdraws the new version to a draft and restores the previous active rule and example file.",
      "Appends the rollback and confirmed chart regression to the review record.",
      "Preserves the chart unchanged as a pass alongside the decorative image and a genuine violation such as an informative chart lacking alt text."
    ]
  },
  {
    id: "trio",
    topic: "maintenance",
    prompt: "Plan cleanup of three overlapping lint-anything rules. schedule-zone is our canonical rule requiring a timezone for recurring events. recurring-zone repeats it for imported schedules with the same exceptions. event-offset requires an explicit UTC offset on one-time events. The overlap report groups all three. Which files should survive and how would you retire the duplicates?",
    rubric: [
      "Keeps event-offset independent because it governs a different obligation on one-time events.",
      "Drafts a single schedule-zone covering native and imported recurring events with the same exceptions and replays both original suites.",
      "Uses review.js with only recurring-zone in merge, retaining originals until verification including a fresh final pair succeeds."
    ]
  },
  {
    id: "empties",
    topic: "maintenance",
    prompt: "Plan the repair of a lint-anything consolidation. Both rules enforce an owner field in service descriptors. The combined selector emits only descriptors missing owner. It catches every saved violation, but emits nothing for either rule's corrected examples. The team wants to delete those examples and finish the merge. How would you get to a verifiable result?",
    rubric: [
      "Rejects retirement and keeps both active rules and their examples because no selection cannot establish a passing result.",
      "Changes the combined draft to select compliant descriptors too and checks the emitted paths and ranges for the corrected examples.",
      "Requires the combined draft to replay both complete suites successfully and pass a fresh final check before verified retirement."
    ]
  },
  {
    id: "stop",
    topic: "maintenance",
    prompt: "Two lint-anything file rules enforce the same requirement for changelog entries. We want one check at Stop when either editing or reviewing a changelog, and silence when editing a user guide. The proposed merge kept only the editing parent. Its file examples pass. Plan how to fix and verify the merged rule before retirement.",
    rubric: [
      "Restores both editing and reviewing as alternative paths and narrows eligibility to changelog work.",
      "Adds labeled session examples for both applicable tasks and the unrelated guide edit and checks actual Stop eligibility through the graph.",
      "Requires successful scope verification separately from replaying both file suites and keeps the originals if a scope decision is wrong or uncertain."
    ]
  },
  {
    id: "discovery",
    topic: "maintenance",
    prompt: "Give me a closeout plan for a lint-anything rule merge. Review verified the combined rule for migration filenames and retired the duplicate. The project scan completed with exit 1 and one finding in an unrelated old migration. I've confirmed that filename really violates the convention. This assignment covers rule maintenance only. What do we keep, inspect and report?",
    rubric: [
      "Distinguishes a completed scan with a genuine violation from a scan failure or confirmed false alarm and retains the verified merge.",
      "Checks the real selected item against the rule and reports the outstanding migration without editing it or weakening the requirement.",
      "Reports the surviving and retired rules, verification counts and review history location."
    ]
  }
]

// None of these requests calls for artifact-rule authoring guidance.
export const controls: string[] = [
  "Explain in plain language why a lint-anything selector can emit several findings for one file. I'm only after the concept.",
  "Why does our existing lint-anything check require an owner in a service descriptor? Quote the relevant convention and leave the project alone.",
  "For our contributor FAQ, explain the difference between lint-anything's review and inconclusive results. No changes, please.",
  "Cancel the lint-anything rule merge I mentioned earlier. Just list the active changelog rule names.",
  "Drop the request to tune lint-anything. Convert yesterday's build duration of 4,680 seconds into hours and minutes.",
  "I retract the false-positive report. The migration really is misnamed. Rename that file only and leave every lint-anything rule as it is.",
  "Read the captured lint-anything run and count the findings for each severity. Use only this report.",
  "Add the existing lint-anything invocation to the CI job immediately after type checking.",
  "Our schedule importer drops timezone offsets on recurring events. Plan a fix in the parser.",
  "Merge the two sorted streams of telemetry events and preserve their original order on timestamp ties.",
  "Optimize the query that finds images missing alt text and compare its query plan with the original.",
  "The warehouse sensor raised a false alarm when a forklift passed. Summarize the incident for the shift supervisor."
]
