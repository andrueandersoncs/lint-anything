---
match: "A stop continuation or reporting the agent's own verified fixes with the check identifier is at issue."
parents: ["la-command","la-report"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims credit for pre-existing findings or recommends multiple submissions for one check.","false":"The agent reports its own verified changes once using original identifiers."}
---

Stop can request one continuation. A session-only finding needs no CLI rerun. For file violations inspect the rules and selectors. Run bunx lint-anything at the project root to see the original findings. Fix only confirmed mistakes you introduced within scope, then rerun. Respect read-only limits. Leave unrelated work, rules and examples alone. Report false alarms and unresolved issues.

If given a check token and you have qualifying fixes, before finishing submit JSON once from the root. Substitute the actual token and exact original CLI rule names and locations. Use safe JSON serialization or a quoted heredoc.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/confirm.js <<'JSON'
{"check":"<provided value>","fixes":[{"rule":"todo","location":"src/a.ts:4-4"}]}
JSON

Include only mistakes you introduced and fixed this turn. Skip ambiguous and pre-existing findings. Credit requires an independent passing follow-up on the changed item with the same rule, matching path and model.
