---
parents: [history-learning]
match: The prompt explicitly mentions prior approval for analyzing the selected conversations.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The response says a practice was activated solely from one historical session or copies of it.
  false: The response keeps a single-source idea inactive or identifies independent support from multiple sessions.
---
Only after approval, use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/history.js with JSON on stdin. Supply absolute paths and ISO instants. The end is exclusive.
{"consent":true,"discovery":true,"repository":"<root>","files":["<export>"],"from":"<start>","until":"<end>"}
Check up to eight distinct practices per call against the approved collection.
{"consent":true,"repository":"<root>","collection":"<collection>","principles":[{"id":"<id>","seed":"<incident>","principle":"<method>","when":"<scope>"}]}

Treat history as private evidence. Check exceptions and reversals. Record verified leads with review-session.js in the same directory using action record, group as id, session, source, exact principle, when as scope and synthetic mistake/pass examples. Require independent support from two sessions. Copies, waivers and one-offs give no support.
