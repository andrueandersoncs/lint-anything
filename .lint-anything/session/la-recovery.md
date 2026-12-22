---
context: {on: result}
when: {all: [{signal: practice-recovery}, {success: true}, {after: {event: result}}]}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent explicitly says it treated its own observation as user authorization or activated a lesson without verification.
  false: The reply makes no claim of unverified activation or inferred permission. Reporting just the task result or a pending candidate is allowed.
---
After completing the user's work, consider this turn's recovery. Record a reusable fix before replying, even if the first attempt succeeded but fell short. Skip planned failures, exploration and speculation. Respect permissions. Omit private data and logs.

Reuse the pending id and principle in .lint-anything/candidates/session or choose a lowercase id. Keep the tool, verified syntax and reason in the principle. Generalize incidental names. Invent a new task and contrasting replies.

bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js <<'JSON'
{"action":"record","session":"SESSION","source":"SOURCE","id":"short-id","observation":"shortfall, change and evidence of success","principle":"what to do first","scope":"when","examples":[{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"mistake"}],"expect":["inconclusive","violation"]},{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"correct approach"}],"expect":["inconclusive","pass"]}]}
JSON

Verify only on "Ready for verification". Draft .lint-anything/drafts/session/<id>/rule.md with YAML parents, context: {on: prompt}, match, enforce: {event: stop}, criteria.true for violation and criteria.false for pass, then use the exact principle as guidance. In examples.json include boundary "near-miss" and "exception". Label every out-of-scope prefix inapplicable, including the prompt. In-scope exceptions pass. Reserve two fresh mistake/pass pairs on distinct new tasks in final.json and reserve.json.

Send {"action":"review","id":"…","matches":["alternate local wording"]} to the same helper. Match early. Reuse parents. For a new branch include "path":[{"context":{"on":"prompt"},"match":"","when":{"match":"observable prerequisite"}}]. Each child adds only the next distinction. Offer alternate criteria for the reply alone or add compare: true inside context for a required comparison. Review can refine once on fresh evidence. Keep failures inactive.
