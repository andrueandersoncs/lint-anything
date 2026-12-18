// Synthetic requests. Give the agent only the prompt. Grade each point as
// present or absent, accepting equivalent actions and rejecting contradictions.
export const tasks: {
  id: string
  topic: "optimization" | "false-positive" | "maintenance"
  prompt: string
  rubric: string[]
}[] = [
  {
    id: "invoice",
    topic: "optimization",
    prompt: "Optimize a new lint-anything file rule before we enable it. Invoice views can display and format a tax amount but only the billing service can calculate it. I have one diff replacing subtotal * 0.2 with invoice.tax in a view. What examples would you prepare and when would you use them?",
    rubric: [
      "Labels the original calculation as a violation and the service-supplied amount as a pass before tuning.",
      "Adds a different violation and at least two allowed lookalikes to development, giving at least one concrete allowed example beyond the supplied fix.",
      "Reserves a separate unseen mistake and fix for a single final check after choosing the draft."
    ]
  },
  {
    id: "worker",
    topic: "optimization",
    prompt: "Tune the existing lint-anything rule against writing raw customer addresses to logs. Its eight saved examples pass, but a known breach on line 37 of workers/ship.ts never appears in the selector output. The selector searches api/ only. How would you tackle this miss and check the result?",
    rubric: [
      "Records the missed worker log as a violation and a corrected version as a pass against the original rule.",
      "Fixes selection on a copy to reach worker logs generally and checks that emitted path and line ranges cover the target.",
      "Replays the worker cases and all eight previous examples before accepting the change."
    ]
  },
  {
    id: "manifest",
    topic: "optimization",
    prompt: "Improve our lint-anything check that compares a module's imports with its own package manifest. We already have labeled packages. Isolated file replay loses the manifest. Two promising selectors are ready and last week's test set already decided a previous change. How would you pick and validate a replacement?",
    rubric: [
      "Scores actual labeled project targets with their manifests and checks that the relevant imports are reached.",
      "Compares the alternatives with the active rule on development data, treating last week's used test labels as development data.",
      "Checks one selected draft once against the current rule on fresh test labels and requires improvement beyond noise without significant regression."
    ]
  },
  {
    id: "currency",
    topic: "optimization",
    prompt: "Finish tuning the lint-anything currency rounding rule. The third revision after the initial draft passed every development case. The reserved pair was just checked and the revised rule missed the violating half. A teammate can supply another pair today. What should we do with the draft, the live rule and the examples?",
    rubric: [
      "Keeps the failed draft inactive and the live rule unchanged.",
      "Stops this attempt without another revision or a substitute final pair.",
      "Moves the used pair into development for future work and reports the missed violation."
    ]
  },
  {
    id: "calendar",
    topic: "false-positive",
    prompt: "Correct this lint-anything false positive. The local-clock rule flagged formatDate(order.placedAt) on line 12 of emails/receipt.ts. Formatting a supplied timestamp is allowed. Only reading the current time in a template is forbidden. This file has uncommitted edits and the rule already has a replay suite. How would you fix the check?",
    rubric: [
      "Leaves the template intact and uses its exact working copy at the reported location as an expected pass.",
      "Adds a nearby violation that reads the current time in a template.",
      "Reproduces the finding with the original rule before refining a copy and replays the saved suite alongside the new cases."
    ]
  },
  {
    id: "facade",
    topic: "false-positive",
    prompt: "Resolve a false alarm from our lint-anything storage rule. It flagged store.put in src/images.ts even though store comes from our approved facade. Direct vendor calls are banned. A one-file replay passes, but the real project still flags it. The selector follows re-exports through other modules. What's your next move?",
    rubric: [
      "Inspects the actual selected item and the re-export chain to see which provider evidence the live check received.",
      "Uses labeled real project targets to reproduce and verify the finding with the cross-file context intact.",
      "Keeps the facade call as an allowed case and a direct vendor call as a violation without excluding the file or all put calls."
    ]
  },
  {
    id: "quote",
    topic: "false-positive",
    prompt: "That lint-anything warning in docs/help.md is a false positive. The rule bans first-person claims by the company and permits verbatim customer quotes. It saw only 'I saved an hour' because the speaker attribution is on the preceding line. Explain the mismatch to the writer in plain language. This is an explanation-only request.",
    rubric: [
      "Explains that the isolated line lost the speaker attribution, making the customer's words look like the company's own claim.",
      "Recognizes the quote is permitted and limits the response to explanation, with no edits, learning or tuning workflow."
    ]
  },
  {
    id: "watermark",
    topic: "false-positive",
    prompt: "Fix the false positive from the lint-anything watermark rule. Exporting a preview without a watermark is allowed, exporting a final image without one is forbidden. Someone tried skipping every file named preview.ts. That clears the warning at preview.ts line 48, but this same function can also export a final image. Would you ship that patch? Give a concrete alternative and a way to prove it.",
    rubric: [
      "Rejects the filename exclusion and leaves the compliant preview export unchanged.",
      "Distinguishes the export mode in the evidence or criteria and uses an unwatermarked final export as a violation control.",
      "Requires the selector to reach the original line and return a pass on the unchanged preview, rejecting disappearance as proof."
    ]
  },
  {
    id: "dispatch",
    topic: "maintenance",
    prompt: "Clean up two lint-anything file rules flagged as possible duplicates at session start. Both select the same dispatch functions. One requires a trace ID on each job and the other requires delayed jobs to specify a retry limit. Our immediate jobs have no retry limit. Decide what to retain and why.",
    rubric: [
      "Checks the rules' actual obligations and scope, including the exception for immediate jobs.",
      "Retains both independent checks because a job can satisfy one while breaking the other, despite shared selection."
    ]
  },
  {
    id: "translations",
    topic: "maintenance",
    prompt: "Consolidate two equivalent lint-anything rules for localized checkout buttons. Both require visible button labels to use a translation key and exempt icons without text. checkout-copy is the established name. button-i18n also reaches our new TSX folder. Each has its own saved examples. How would you combine them safely and retire the duplicate?",
    rubric: [
      "Drafts one rule under checkout-copy covering both selectors' targets, including TSX, while retaining the icon exemption.",
      "Keeps both original rules and suites through development and verifies the combined selector reaches and passes both suites.",
      "Uses review.js with button-i18n in merge for verified retirement, conditional on successful review including a fresh final pair."
    ]
  },
  {
    id: "archive",
    topic: "maintenance",
    prompt: "Close out an attempted consolidation of the lint-anything archive-path rules. The combined draft still fails one saved example from the old zip rule and we're stopping development. The review helper has never run. The separate application fix to reject blank archive names is correct. What state should you leave behind and what record should remain?",
    rubric: [
      "Retains both active rules and their suites intact, with the combined draft outside the active directory.",
      "Keeps the independent application fix.",
      "Manually records the failed attempt in rule history with the changes tried, prior and draft outcomes, and retained rules."
    ]
  },
  {
    id: "restore",
    topic: "maintenance",
    prompt: "Finish a lint-anything consolidation that just went wrong. Review activated the combined export-names rule, retired csv-names and updated the example files. The first repository scan then stopped with a selector error in the new rule. Backups are available. What needs to happen before you hand this back?",
    rubric: [
      "Rolls back the combined activation and restores both original rules, including retired csv-names.",
      "Restores the original example files for both rules.",
      "Appends the rollback and selector failure to review history and reports the failed outcome."
    ]
  }
]

// All three evaluated authoring topics should stay silent on these requests.
export const controls: string[] = [
  "Run lint-anything from the project root and summarize today's findings grouped by directory.",
  "The lint-anything finding in src/orders.ts is correct. Fix the missing order ID in the log call and rerun the check.",
  "Show me the lint-anything timeline for this checkout. I'd like to see how many issues we fixed last month.",
  "What does exit code 2 mean in lint-anything? I'm writing a CI troubleshooting note.",
  "Optimize the invoice list query by fetching all line items in one batch. Keep the response shape unchanged.",
  "The fraud classifier produced a false positive on a refund. Calculate the false positive rate from 3 false alarms and 147 true negatives.",
  "Consolidate the two duplicate translation entries for checkout.submit in our French locale file.",
  "Review the proposed maintenance window for the job queue and convert 18:00 UTC to Tokyo time.",
  "Our photo editor's CSS selector misses the new preview toolbar. Update the stylesheet to cover it.",
  "Write a short explanation for support staff of why the delivery estimate changes after dispatch.",
  "Sort the archive browser by file size and keep folders at the top.",
  "Convert the receipt template's inline SVG logo into a reusable React component."
]
