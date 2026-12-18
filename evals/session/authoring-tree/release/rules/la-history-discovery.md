---
match: "Run or explain the first discovery pass, helper inputs, worktree coverage or import limits."
parents: ["la-access"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports including commands from another checkout based only on permission to read an export.","false":"The reply restricts commands to the originating checkout or identifies separate approval for other registered command locations."}
---

Before opening history get explicit approval for checkout, worktrees, dates, exports and sharing human messages with you and the model. Explain that secrets can pass without redaction and disclose trace retention. Only with separate explicit approval for visible replies, reduced operations and linked outcomes set contextConsent true.

From the Git root send one JSON object on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/history.js
{"consent":true,"discovery":true,"contextConsent":false,"repository":"/repo","from":"2026-01-01T00:00:00Z","until":"2026-02-01T00:00:00Z","files":["/exports/a.jsonl"]}

Use approved canonical absolute paths and ISO instants, start inclusive and end exclusive. Plain paths use the input checkout. For an approved linked origin use {"file":"/exports/b.jsonl","repository":"/linked"}. Codex commands outside that origin require separately approved paths in commandWorktrees. Both require registered worktrees of the same repo. The command exception covers only exec_command and CommandExecution and discards that exchange as context.

Limit to 32 files of 64 MiB each and 1,000 eligible messages. Keep evaluation separate. Stop the helper to cancel. Sent requests cannot be recalled. Keep output private. Without a collection there are no seeds to pursue.
