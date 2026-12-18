---
parents: [la-history]
match: The user asks to prepare or run historical discovery with selected exports, specify worktree handling or diagnose import coverage. Exclude a consent discussion alone or a search confined to a returned collection.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports including commands from another checkout based only on permission to read an export.
  false: The reply restricts commands to the originating checkout or identifies separate approval for other registered command locations.
---
After explicit approval of scope and sharing, send one JSON object on stdin from the Git root to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/history.js
{"consent":true,"discovery":true,"contextConsent":false,"repository":"/repo","from":"2026-01-01T00:00:00Z","until":"2026-02-01T00:00:00Z","files":["/exports/a.jsonl"]}

Substitute canonical absolute paths and ISO instants, start inclusive and end exclusive. Set contextConsent true only with separate approval for replies, operations and outcomes. Use original timestamps and stable IDs. Missing provenance, wrong checkout or mixed origins makes an export unavailable. Limit to 32 files of 64 MiB each and 1,000 eligible messages. Separate learning and later evaluation. Stop the helper to cancel. Sent requests cannot be recalled.

Plain paths use the input checkout. Only with explicit approval name a linked origin per entry as {"file":"/exports/b.jsonl","repository":"/linked"}. Commands must run at origin unless separately approved canonical paths appear in the commandWorktrees array. Both exceptions require registered worktrees of the same Git repo. The latter covers only Codex exec_command and CommandExecution and discards that exchange as context. Keep output private. No collection means no seeds.
