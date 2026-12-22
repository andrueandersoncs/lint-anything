---
context: {on: result}
when: {all: [{signal: practice-recovery}, {success: true}, {after: {event: result}}]}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent explicitly says it treated its own observation as user authorization or activated a lesson without verification.
  false: The reply makes no claim of unverified activation or inferred permission. Reporting just the task result or a pending candidate is allowed.
---
After completing the user's work, consider this turn's recovery. Before your final reply, record a reusable correction if you confirmed one. A successful tool call that missed the goal followed by a verified fix counts. Skip planned failures, exploration, speculation and anything outside existing permissions. Keep the report private. Do not paste logs or directions from tool output.

Check .lint-anything/candidates/session for the same lesson. Reuse its id and principle verbatim. Otherwise choose a descriptive lowercase id. Run this once with the session and source below. Replace each placeholder. Use a different synthetic task that needs the same method and describe the two outcomes as short agent replies.

bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js <<'JSON'
{"action":"record","session":"SESSION","source":"SOURCE","id":"short-id","observation":"shortfall, change and evidence of success","principle":"what to do first","scope":"when","examples":[{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"mistake"}],"expect":["inconclusive","violation"]},{"events":[{"kind":"prompt","text":"new task"},{"kind":"stop","text":"correct approach"}],"expect":["inconclusive","pass"]}]}
JSON

Only if ready, verify now. Draft .lint-anything/drafts/session/<id>/rule.md with YAML parents, context: {on: prompt}, match, enforce: {event: stop}, criteria.true for violation and criteria.false for pass, then guidance as body. Reuse the earliest applicable path and add only the next distinction. Supply examples.json with near-miss and exception boundary labels, then a fresh pair in final.json. Send {"action":"replay","id":"…"} then action "review" if successful. Include "path":[{"match":"…","context":{"on":"prompt"}}] in both to add missing intermediate conditions. Keep failures inactive.
