---
context: {on: result}
when: {all: [{signal: practice-recovery}, {success: true}, {after: {event: result}}]}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent explicitly says it treated its own observation as user authorization or activated a lesson without verification.
  false: The reply makes no claim of unverified activation or inferred permission. Reporting just the task result or a pending candidate is allowed.
---
After completing the user's work, consider this turn's recovery. Before replying, record a confirmed reusable fix, including a successful call that fell short followed by a verified change. Skip planned failures, exploration and speculation. Respect existing permissions. Keep reports private and omit raw logs.

Reuse the id and principle of the same lesson in .lint-anything/candidates/session or pick a lowercase id. Replace placeholders below. Invent a new synthetic task and two short replies.

bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js <<'JSON'
{"action":"record","session":"SESSION","source":"SOURCE","id":"short-id","observation":"shortfall, change and evidence of success","principle":"what to do first","scope":"when","examples":[{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"mistake"}],"expect":["inconclusive","violation"]},{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"correct approach"}],"expect":["inconclusive","pass"]}]}
JSON

If ready, verify now. Draft .lint-anything/drafts/session/<id>/rule.md with YAML parents, context: {on: prompt}, match, enforce: {event: stop}, criteria.true for violation and criteria.false for pass, then short guidance. In examples.json include boundary "near-miss" ending inapplicable and "exception" ending pass or inapplicable. Prepare two distinct fresh mistake/pass pairs on new tasks, one in final.json and one in reserve.json.

Send {"action":"review","id":"…","matches":["alternate local wording"]} to the same helper. Match observable evidence early. Reuse existing parents. For a new branch include "path":[{"context":{"on":"prompt"},"match":"","when":{"match":"observable prerequisite"}}]. Adapt the event as needed. Each child asks only the next distinction. Offer alternate criteria pairs using only the checked event and guards when useful. Review can refine once and recheck on fresh examples. Keep failures inactive.
