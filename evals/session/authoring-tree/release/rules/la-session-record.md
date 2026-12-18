---
match: "Recording support, conflicts or objections for a session practice. Includes practice-leads, practice-record and practice-conflict. Exclude file candidates and seeking history consent."
parents: ["la-collect","la-lead"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports counting repeated observations in a single session as independent votes for a pending practice.","false":"The agent counts that session once and either leaves the practice inactive or identifies separate independent support."}
---

For evidence about agent conduct, record each practice separately. Confirm feedback after the task. Skip canceled, read-only, restricted, one-off, sensitive or unclear cases. Check .lint-anything/session/ and .lint-anything/candidates/session/. Reuse pending IDs and principles. New IDs match ^[a-z0-9][a-z0-9_-]{0,79}$.

For each independent source send one JSON object on stdin from the Git root to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js
{"action":"record","id":"units","session":"<session>","source":"<source>","principle":"Give units.","scope":"Latency reports.","examples":[{"events":[{"kind":"prompt","text":"Report latency."},{"kind":"stop","text":"12"}],"expect":["inconclusive","violation"]},{"events":[{"kind":"prompt","text":"Report latency."},{"kind":"stop","text":"12 ms"}],"expect":["inconclusive","pass"]}]}

Reconstruct the mistake or endorsed pass in order with a contrasting case. Share only synthetic details. Keep messages, host IDs, URLs, private reasoning, raw output and personal data private. Use the direct learning hook’s one-use values or each lead’s own session and source, group as id, exact principle and returned when as scope. For confirmed conflict use the conflict source, existing ID and empty examples array to suspend promotion. Fix schema errors with the same lead this turn.

The model checks against evidence encrypted locally for up to 24 hours. Verify direct standing feedback immediately when ready. Implicit, historical and extracted methods need two independent sessions. Copies add nothing. Otherwise leave inactive. Candidates expire 30 days after support. To dismiss set frontmatter status to dismissed. Never rename closed rules.
