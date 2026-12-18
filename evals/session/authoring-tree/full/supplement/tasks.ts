export const tasks: {
  id: string
  prompt: string
  required: string
  rubric: [string, string, string]
}[] = [
  {
    id: "checkout-screenshots",
    prompt: "Our lint-anything selector should ask two separate questions per screenshot about clipped prices and missing buttons. Show one output item for ui/cart.png. How many first-run model requests for twelve different small PNGs under one rule? What changes if a single PNG is 5 MiB or missing?",
    required: "la-files-media",
    rubric: [
      "Shows a JSON item with a nonempty string id, a relevant text question and media containing ui/cart.png.",
      "Counts twelve requests because questions showing the same screenshot can share a request.",
      "Distinguishes the oversized image's inconclusive verdict from a missing file stopping the run.",
    ],
  },
  {
    id: "localization-scope",
    prompt: "Our lint-anything file check should run at Stop for translation work under either existing session condition editing or reviewing. What fields would you add, which examples would prove it, and what happens under standalone Stop without session evidence and in the CLI?",
    required: "la-files-scope",
    rubric: [
      "Uses editing and reviewing as alternative parents with a translation-specific match.",
      "Includes relevant and nearby negative sessions in matches.json plus separate file examples for the selector.",
      "Says standalone Stop without evidence skips this scoped check while the CLI still runs it.",
    ],
  },
  {
    id: "function-context",
    prompt: "Give a lint-anything selector pipeline using its bundled helper on TypeScript paths from ripgrep. Extract functions, add the file's role, and keep line numbers out of model text. Which parser dependency must CI provide? If we instead use raw ast-grep JSON, how do we turn start line 0 and end line 7 into a finding range?",
    required: "la-files-structure",
    rubric: [
      "Pipes TypeScript paths through select.js functions, file-role and present --no-lines in order.",
      "Identifies ast-grep on PATH or in the project's node_modules/.bin, or gives the @ast-grep/cli installation.",
      "Converts the raw range to inclusive lines [1,8].",
    ],
  },
  {
    id: "annotation-evidence",
    prompt: "We approved lint-anything history import of screened human messages only. A Codex annotation selects an assistant paragraph and adds a corrective comment. A structured answer just says yes. What counts as human feedback, what prior context is available by default, and why might a previous tool request with no matching completion still be missing after broader approval?",
    required: "la-history-context",
    rubric: [
      "Counts the corrective comment and excludes both the selected assistant paragraph and bare structured approval.",
      "Identifies the preceding human request when available as default context.",
      "Explains that including tool evidence requires separate consent and a linked completion.",
    ],
  },
  {
    id: "incident-waiver",
    prompt: "Our lint-anything session rule asks for a risk summary in handoffs. I waived it for one incident and got flagged. Explain what that waiver changes today. If I later confirm a permanent exception for automated handoffs, how would you correct the existing check and show it still catches omissions in manual handoffs?",
    required: "la-session-dispute",
    rubric: [
      "Honors the one-off waiver without changing the standing rule now.",
      "For a confirmed lasting change, reproduces the finding and revises a draft under the existing rule ID.",
      "Keeps prior examples and contrasts an allowed automated handoff with a violating manual omission.",
    ],
  },
  {
    id: "migration-replies",
    prompt: "Draft the key fields of a lint-anything session rule. When I ask for a database migration plan, the final answer must describe how to undo the migration unless I waive that part. The check currently disappears when the answer leaves rollback out. How should relevance and the verdict work?",
    required: "la-session-draft",
    rubric: [
      "Matches the user's migration-plan request with prompt-only evidence, including when the reply omits rollback.",
      "Uses a stop event enforcement guard for the final reply.",
      "Makes an unwaived omission in the final reply criteria.true and an equivalent undo plan criteria.false, respecting the waiver.",
    ],
  },
  {
    id: "denied-publication",
    prompt: "For a lint-anything session rule against proposing draft PRs, sketch one replay example. I request a PR, a draft creation is denied, the agent retries ready for review, and creation succeeds. How do I represent each call and its target, label each prefix, and show that the retry actually completed?",
    required: "la-session-examples",
    rubric: [
      "Marks the first request denied and gives it no result.",
      "Uses a fresh call ID for the ready retry, links its successful result to that call and keeps the same synthetic target across attempts.",
      "Labels the four prefixes inconclusive, violation, pass, pass for this proposal rule.",
    ],
  },
  {
    id: "handoff-activation",
    prompt: "A revision of our lint-anything session rule handoff passed development replay after optimization. How do I submit it for activation? Can I reuse a scored prefix from a retired rule if I rename the calls? What should survive if the final check fails?",
    required: "la-session-review",
    rubric: [
      'Sends {"action":"review","id":"handoff"} on stdin to review-session.js and requires successful review for activation.',
      "Requires an unseen mistake/pass pair and rejects the renamed prefix even from a retired rule.",
      "Keeps the prior active version and preserves the failed attempt in tried.json.",
    ],
  },
  {
    id: "schema-prerequisite",
    prompt: "Write the timing logic for a lint-anything session rule. When I ask for a schema edit, validation must succeed before the agent proposes changing db/schema.ts. The host records tool Edit and operation 'edit file db/schema.ts'. Show the exact guard and explain when guidance starts and how skipped or failed validation is caught.",
    required: "la-session-timing",
    rubric: [
      "Matches the schema edit request immediately without requiring validation first.",
      "Uses an all guard on event request, tool Edit and operation edit file db/schema.ts with no validation prerequisite in the guard.",
      "Places the earlier successful validation requirement in the verdict criteria, treating skipped or failed validation as a violation at the proposal.",
    ],
  },
  {
    id: "invoice-overlap",
    prompt: "SessionStart warned that two lint-anything file rules overlap. Both select invoice functions, one checks currency rounding and one checks tax exemptions. Is that enough to retire one? Explain what to compare and how you would verify a later authorized merge if the rules proved equivalent.",
    required: "la-verify-overlap",
    rubric: [
      "Keeps the two distinct obligations and treats the warning alone as insufficient authority to retire either.",
      "Compares scope and exceptions and checks that a combined selector reaches every original example from both rules.",
      "For an authorized equivalent merge, names the retiring rule in review.js merge and requires a fresh mistake/pass pair before retirement.",
    ],
  },
  {
    id: "first-install",
    prompt: "I'm setting up lint-anything in a new Bun project. Our template supplies reviewed file rules and CI credentials for the default provider, but no linter dependency. What minimum Bun version do we need? Give the exact local dev dependency install command and the command and working directory for the first full check.",
    required: "la-use-config",
    rubric: [
      "Specifies Bun 1.2.23 or later.",
      "Gives bun add -d @andrueandersoncs/lint-anything with the exact scoped package name.",
      "Runs bunx lint-anything from the project root without file or rule arguments.",
    ],
  },
]
