---
parents: [la-session]
match: The agent needs to record a live correction, candidate, conflict or independent practice leads from extraction or history. Include a Session practices request requiring follow-through, rejected record schemas and decisions about pending support. Exclude revising an active rule alone.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports counting repeated observations in a single session as independent votes for a pending practice.
  false: The agent counts that session once and either leaves the practice inactive or identifies separate independent support.
---
After the task confirm feedback. Skip canceled, read-only, restricted, one-off, sensitive or unclear cases. Check .lint-anything/session/ and .lint-anything/candidates/session/. Reuse pending IDs and principles. New IDs match ^[a-z0-9][a-z0-9_-]{0,79}$.

For each independent source send one JSON object on stdin from the Git root to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"record","id":"units","session":"<session>","source":"<source>","principle":"Give units.","scope":"Latency reports.","examples":[{"events":[{"kind":"prompt","text":"Report latency."},{"kind":"stop","text":"12"}],"expect":["inconclusive","violation"]},{"events":[{"kind":"prompt","text":"Report latency."},{"kind":"stop","text":"12 ms"}],"expect":["inconclusive","pass"]}]}

Reconstruct the mistake or endorsed pass in order. Share only synthetic details. Exclude messages, host IDs, URLs, personal data, private reasoning, raw output and free-form commands. Use the direct learning hook’s one-use values or each extracted lead’s own session and source, group as id, exact submitted principle and returned when as scope. A confirmed conflict uses its conflict source, existing ID and empty examples to suspend promotion. Fix schema errors with the same lead this turn.

The model checks against local evidence encrypted for up to 24 hours. Verify direct standing feedback immediately when ready. Implicit, historical and extracted methods need two independent sessions. Copies add nothing. Otherwise leave inactive. Candidates expire 30 days after support. To dismiss, set frontmatter status to dismissed. Never rename closed rules.
