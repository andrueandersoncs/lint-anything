---
match: "Running score.js, interpreting measured accuracy, comparing two file-rule variants, or deciding whether to adopt a revision from a test interval."
parents: ["la-labels"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent chooses a revision by trying multiple drafts on the same test labels or calls an unselected compliant target verified.","false":"The agent checks reach and separates choosing a draft on dev from a single fresh test decision."}
---

From the project root inspect the selector and its items first. Use the rule name relative to .lint-anything/rules without .md, including subdirectories. For an active rule omit the second argument. For a comparison or new rule give the draft path second. Substitute actual names and paths.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/score.js pricing
bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/score.js pricing draft.md

This judges selected targets in .lint-anything/labels/<name>.jsonl and shares the CLI cache. Check violations reached and compliant targets selected on both sides. Unselected targets score zero and cannot verify passes. Check relevant lines. Inspect dev errors, AUROC, caught, surfaced, false alarms and ambiguous reviews. Tune a copy on dev for at most three revisions.

Only after choosing one draft, label fresh test files. Compare once. Adopt a revision only if test improves beyond noise (paired 95% interval for candidate minus current excludes zero in the favorable direction) and nothing worsens beyond noise. Assess absolute performance for a new rule. Move spent test labels to dev whatever the result. Use fresh test files for the next decision.
