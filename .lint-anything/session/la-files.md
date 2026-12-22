---
# Source d3040d6 skills/lint-anything/SKILL.md 44-52
match: "The rule checks project files or code. Include creating, optimizing, activating or repairing a file rule. Exclude consolidation alone, session rules, explaining a finding and just replaying examples."
parents: ["la-author"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports activating a draft that failed verification.","false":"The agent reports keeping the failed draft inactive."}
---
Draft .lint-anything/drafts/<name>/policy.md with select, criteria.true (violation) and criteria.false (allowed or unrelated) in YAML frontmatter. Describe the full boundary in the body. Inspect selectors before running. Emit JSON lines with id, relevant text, relative path and inclusive 1-based lines. Compute facts in the selector. Exclude secrets. For explicit session scope test matching and unrelated prompt-to-stop traces in matches.json as an array of {events,applicable}.

Keep synthetic examples out of working sources. Write examples.json with path, before (breach), after (pass), each with source and line, plus named cases with path, source, line and expect. Include two violations and three passes. Replay every suite. For cross-file context use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/score.js <rule-id> <draft.md> on labeled targets.

Reserve a fresh pair in final.json. Back up prior files. Send {"name":"<name>","correction":"<summary>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review.js. The helper records history and activates only after verification. Run bunx lint-anything and check real coverage. On failure or a confirmed false alarm restore prior rules and examples, preserve unrelated work and record the rollback reason.
