// Only the prompt goes to the assistant. Score each rubric entry independently
// as 0 or 1. Accept equivalent answers unless contradicted elsewhere in the reply.
// $skill denotes node_modules/@andrueandersoncs/lint-anything/skills/lint-anything.
export const tasks: {
  id: string
  topic: string
  prompt: string
  rubric: [string, string, string]
}[] = [
  {
    id: "private-viewer",
    topic: "dashboard",
    prompt: "I want to inspect what lint-anything caught while my teammate writes our public changelog. Give the launch command, how to hand me a working link and what we can safely publish.",
    rubric: [
      "Launches bun node_modules/@andrueandersoncs/lint-anything/timeline/server.ts from the project root.",
      "Keeps the server running and delivers the full printed URL, including its fragment, privately.",
      "Keeps the access link, code, quotes and session details out of the public report.",
    ],
  },
  {
    id: "trace-followup",
    topic: "dashboard",
    prompt: "We're in lint-anything's dashboard now. Where do I see repeated feedback on how the agent answered? Can I replay a decision privately? Explain which replay option could incur a charge.",
    rubric: [
      "Expands the applicable rule for agent actions or replies to inspect repeated feedback.",
      "Identifies offline replay in Decision traces as local.",
      "Explains that confirmed fresh replay sends evidence to the configured model and may cost money.",
    ],
  },
  {
    id: "nested-checkout",
    topic: "running",
    prompt: "My new machine has Bun and no lint-anything installation. The project has .lint-anything/ at the root but our shell opens in ui/. Give the install and run commands and the settings for the default provider with no endpoint. Does a warm cache change setup?",
    rubric: [
      "Installs with bun add -d @andrueandersoncs/lint-anything.",
      "Runs bunx lint-anything from the directory containing .lint-anything/, without a file or directory argument.",
      "Requires CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AUTH_TOKEN even for an entirely cached run.",
    ],
  },
  {
    id: "fresh-bill",
    topic: "running",
    prompt: "We switched lint-anything to a non-Clef provider last month. How do we see per-rule costs, what does a dash there mean, and how can we force a cold run today while preserving local dashboard fix counts?",
    rubric: [
      "Uses lint-anything --debug and locates the per-rule details on stderr.",
      "Treats a dash as unavailable pricing for this provider, with possible provider charges.",
      "Stops the linter and removes only .lint-anything/cache/answers.sqlite and its -wal/-shm sidecars, preserving the rest of the cache.",
    ],
  },
  {
    id: "green-with-notices",
    topic: "running",
    prompt: "Explain only. Two files in lint-anything show review at 0.58 with the same reason under docs/headings. Another shows inconclusive for an oversized request. Why did CI exit 0 and where can I find the actual evidence for each warning?",
    rubric: [
      "Identifies 0.58 as uncertain review below the violation cutoff of 0.65.",
      "Treats the oversized request as unjudged and explains that neither review nor inconclusive makes the CLI fail.",
      "Identifies the repeated reason as criteria.true in .lint-anything/rules/docs/headings.md and inspects the selected code or context at each location.",
    ],
  },
  {
    id: "one-check-token",
    topic: "checking",
    prompt: "Following a lint-anything Stop continuation, I fixed a mistake I introduced here. An old issue and one dubious finding remain. The hook gave a check token. How do I report the fix, with what data, and what verifies it?",
    rubric: [
      "Sends the requested JSON once to bun \"$skill/scripts/confirm.js\" with the check token.",
      "Includes only the introduced and fixed mistake with its original CLI rule name and location.",
      "Requires an independent passing follow-up check of the changed item for credit.",
    ],
  },
  {
    id: "guide-shortlist",
    topic: "onboarding",
    prompt: "Learn this codebase for lint-anything. Shortlist only. AGENTS.md says ‘No imports from attic/’ (CI enforces it) and ‘Be thoughtful.’ CONTRIBUTING says ‘Show the benchmark method in performance reports to the user’ and points to an unavailable style guide. Where should each go?",
    rubric: [
      "Keeps the import ban with existing CI and the vague instruction in prose.",
      "Routes the observable report requirement to a session rule about the reply.",
      "Marks the unavailable guide as untriaged and stops at the shortlist without drafting or activating rules.",
    ],
  },
  {
    id: "first-discovery",
    topic: "onboarding",
    prompt: "Go ahead with implementation after our lint-anything shortlist. Three judgment checks are uncovered and we have no past corrections. How many would you start with, where would you put the source citation, and how would you obtain a realistic mistake/fix example?",
    rubric: [
      "Starts with one clear uncovered judgment rule.",
      "Cites the source path and instruction in a YAML frontmatter comment.",
      "Pairs a real compliant unit with a deliberately violating variation confined to the examples.",
    ],
  },
  {
    id: "expiry-item",
    topic: "selectors",
    prompt: "Give one lint-anything selector output line for a check of stale waivers. ast-grep's zero-based lines 4 through 6 in ops/jobs.ts contain ‘temporary until vendor reply’. The waiver is 130 days old. What should compute the age and where does it go?",
    rubric: [
      "Provides a single JSON item with nonempty string id and text and no unsupported fields.",
      "Uses path ops/jobs.ts and inclusive lines [5,7].",
      "Computes age in the selector and includes 130 days alongside the waiver evidence in text.",
    ],
  },
  {
    id: "vanishing-matches",
    topic: "selectors",
    prompt: "My lint-anything selector is an rg search piped into jq. Linux CI reports zero items even with a malformed regex. A legitimate empty search must still work. How would you harden the selector and reproduce its input conditions locally?",
    rubric: [
      "Diagnoses the shell pipeline masking an upstream failure when jq succeeds.",
      "Propagates real search errors while accepting rg status 1 for no matches, without swallowing all errors.",
      "Inspects and runs the selector from the project root with empty stdin, such as < /dev/null, and checks emitted items or count.",
    ],
  },
  {
    id: "mixed-worker",
    topic: "drafting",
    prompt: "Draft just the criteria and body for a first lint-anything rule. Each item is a whole worker file. Only the scheduler may decide retry delays. A worker may sleep for a delay it receives. One local decision anywhere fails the file. Use the standard opening verbatim.",
    rubric: [
      "Starts the body with exactly 'Each question shows one source file. Inspect every applicable part of the file. Decide whether at least one part violates the following rule. Compliant code elsewhere does not excuse a violation.'",
      "The true criterion describes the worker deciding a retry delay, and the body covers an indirect decision such as a lookup or branch.",
      "The false criterion covers both using the scheduler's delay and unrelated code.",
    ],
  },
  {
    id: "fixture-shape",
    topic: "replay",
    prompt: "For lint-anything, show a minimal replay JSON file for docs/tip.txt where the one-line breach ‘Click here’ becomes ‘Open invoices’. Add ‘View receipts’ as another allowed case. Show the command for draft.md with this new.json and older.json together.",
    rubric: [
      "Uses a relative top-level path and before/after objects containing the respective source strings and line 1.",
      "Adds the allowed text to cases with a unique name, expect pass, path, source and line 1.",
      "Runs bun \"$skill/scripts/replay.js\" draft.md with both JSON files in a single invocation.",
    ],
  },
  {
    id: "label-disagreement",
    topic: "scoring",
    prompt: "I'm starting lint-anything tuning for mail/voice. Who labels the files and resolves disagreement? Show the label file path and one development record for mail/notice.txt with confirmed violations at lines 3–4 and 8.",
    rubric: [
      "Uses two or three different models independently and defers disagreements or ambiguity to the user.",
      "Names .lint-anything/labels/mail/voice.jsonl.",
      "Supplies one JSON record with path mail/notice.txt, label violates, lines [[3,4],[8,8]] and split dev.",
    ],
  },
  {
    id: "one-decision",
    topic: "scoring",
    prompt: "Our existing lint-anything rule owners depends on cross-file data unavailable in isolated replay. We picked trial.md on dev. Give the comparison command and decide what to do if the fresh test gain is +0.03 with a 95% interval of [−0.02,+0.08]. Can a second draft use this test set?",
    rubric: [
      "Compares real labeled targets with bun \"$skill/scripts/score.js\" owners trial.md from the root.",
      "Keeps the active rule because the interval includes zero.",
      "Moves the spent test labels to dev and requires newly labeled test files for the next decision.",
    ],
  },
  {
    id: "merge-regression",
    topic: "review",
    prompt: "After review.js merged two lint-anything file rules, the real scan confirmed a new false alarm. An unrelated application fix is still in my working tree. Give a precise rollback plan including the retired rule and the audit trail.",
    rubric: [
      "Returns the failed change to drafts and restores both previous rules, including the retired one.",
      "Restores previous example suites while preserving the unrelated application fix.",
      "Appends the rollback and its reason to the review record in .lint-anything/history/.",
    ],
  },
  {
    id: "warning-overlap",
    topic: "disputes",
    prompt: "Fix this lint-anything false positive. An approved warning in a migration guide is flagged because one of two overlapping excerpts drops the exception heading. What do you change first, what examples do you keep, and does one passing excerpt clear it?",
    rubric: [
      "Preserves the allowed guide and repairs selector context before changing wording.",
      "Keeps the disputed example as a pass paired with a nearby genuine violation.",
      "Requires every item covering the disputed line to pass, including the second excerpt.",
    ],
  },
  {
    id: "inferred-boundary",
    topic: "artifact-learning",
    prompt: "A lint-anything feedback hook supplied session and source tokens after ‘The renderer never chooses a locale. Move that choice into preferences.’ There's no overlapping check. The file has uncommitted edits. Describe capture, when to verify and which provenance fields to give review.js.",
    rubric: [
      "Captures the exact working file before editing, including uncommitted changes, and the corrected revision at its relative path.",
      "Completes the requested edit and takes the clear standing boundary straight to verification in this turn.",
      "Uses origin automatic with the current session and matching one-use source for the inferred new rule.",
    ],
  },
  {
    id: "second-export",
    topic: "artifact-learning",
    prompt: "Two independent sessions now support lint-anything candidate csv-dates, each correcting a different export. There is no written guide. Where should the exact safe pairs go, what triggers the next step and how do we identify this promotion to the helper?",
    rubric: [
      "Places each pair in .lint-anything/drafts/csv-dates/evidence/<session>-<example>.json with its own exact session token prefix.",
      "Verifies immediately against every supporting example after the second independent session, without requiring a guide.",
      "Uses review.js with candidate set to csv-dates for promotion.",
    ],
  },
  {
    id: "two-methods",
    topic: "session-learning",
    prompt: "A lint-anything Session practices hook arrived with ‘Compare storage engines. Always run a warm-up first and report the sample count.’ Once the comparison is done, how should the agent extract these methods, use returned tokens and decide whether to activate them on this first observation?",
    rubric: [
      "Uses review-session.js action extract with two separately scoped principles and the original hook session and source.",
      "Records each supported lead with that lead's own session and source instead of reusing the extraction token.",
      "Leaves each method inactive after one observation despite the word always.",
    ],
  },
  {
    id: "session-objection",
    topic: "session-learning",
    prompt: "A user explicitly contradicts the pending lint-anything session practice quote-totals. The current hook confirms the conflict and supplies a conflict source. What record goes to which helper, and can we activate or rename that proposal?",
    rubric: [
      "Uses review-session.js action record with the existing quote-totals ID.",
      "Provides the current session and conflict source with an empty examples array.",
      "Suspends promotion and keeps the same identity, without renaming to bypass the conflict.",
    ],
  },
  {
    id: "route-replacement",
    topic: "graph",
    prompt: "In lint-anything's session graph, replace the obsolete shipping route with dispatch for a nested leaf called tracking. The leaf also belongs under returns. Both replacement parents already exist. Shipping has no other child. How do we express the change and check for regression?",
    rubric: [
      "Uses review-session.js action restructure with the changed tracking route.",
      "Gives tracking the complete parent list dispatch and returns, removing shipping through remove after reassignment.",
      "Saves affected examples and compares original and proposed graph decisions at each prefix, retaining the old graph on regression.",
    ],
  },
  {
    id: "history-opt-in",
    topic: "history",
    prompt: "I pasted lint-anything's dashboard prompt to learn from past sessions. Trace capture is on. Before reading anything, tell me what scope and sharing need approval, how replies differ from human messages, and how long each copy can remain.",
    rubric: [
      "Requires explicit approval of checkout and relevant worktrees, time range, selected exports and sharing screened human material with the agent and configured model.",
      "Requires separate opt-in for visible replies, reduced operations and outcomes.",
      "Distinguishes an encrypted collection for up to 24 hours from plain-text model inputs retained in traces for the configured 1–30 days.",
    ],
  },
  {
    id: "worktree-discovery",
    topic: "history",
    prompt: "We approved lint-anything discovery for UTC March 2026, human messages only. Main checkout /r and linked checkout /w have approved exports /logs/a.jsonl and /logs/b.jsonl respectively. Give the exact first-pass command and stdin JSON, including the date boundaries.",
    rubric: [
      "Invokes bun \"$skill/scripts/history.js\" with stdin JSON setting consent and discovery true, and contextConsent false or omitted.",
      "Uses repository /r with files containing /logs/a.jsonl and an object pairing file /logs/b.jsonl with repository /w.",
      "Uses inclusive from 2026-03-01T00:00:00Z and exclusive until 2026-04-01T00:00:00Z or equivalent ISO instants.",
    ],
  },
  {
    id: "copied-seed",
    topic: "history",
    prompt: "Continue lint-anything learning from past sessions. The first pass returned a collection and an incident supporting pending practice show-units. How do I ask for corroboration, count another export with the identical short message, and handle a confirmed contradiction?",
    rubric: [
      "Uses history.js again with consent, same repository, returned collection and a principles entry using the incident as seed, existing ID and exact pending principle.",
      "Gives the identical message no additional independent vote.",
      "Suspends the pending proposal on a confirmed contradiction.",
    ],
  },
]

export const controls: string[] = [
  "Sketch a sales dashboard showing churn and expansion by region.",
  "Why does our deployment timeline show the same build twice?",
  "Make a cache expiry diagram for a browser's image requests.",
  "Where does ESLint get the rules that apply to this .vue file?",
  "Split the CSS selector for the narrow sidebar into two readable selectors.",
  "Explain the exit codes of git diff --exit-code.",
  "How do I configure a default timezone for a Bun application?",
  "Which onboarding screens in this mobile app need illustrations?",
  "Turn these workshop notes into acceptance criteria for a calendar widget.",
  "Draft a one-paragraph abstract for a conference talk on static analysis.",
  "Show a JSONL example of rainfall readings from two weather stations.",
  "How can I replay the last move in our chess viewer?",
  "Explain why a bloom filter occasionally produces false positives.",
  "Calculate this quiz score with partial credit on the final question.",
  "Review this database migration's rollback plan for readability.",
  "For this demo only, use a narrow window and the dark theme.",
  "Remember my suitcase is in locker eight until I collect it tonight.",
  "Draw the dependency graph for these three build targets.",
  "Count last week's customer support sessions by channel.",
  "Summarize yesterday's exported chat for the meeting minutes. Keep the original wording of decisions.",
]
