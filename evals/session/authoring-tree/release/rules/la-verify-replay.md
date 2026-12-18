---
match: "Need the replay helper or example format for a file policy, including JSON examples and checking both sides of a false positive. If a read is required first, it must have succeeded. Exclude labeled scoring and session rules."
parents: ["la-validate","la-file-ready"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent declares replay successful for an unreached line or a pass case that only received review.","false":"The agent requires actual coverage and the expected verdict for each replay target."}
---

Inspect the rule and selector before execution. Only run an authorized check after any required read succeeds. From the project root supply the actual rule path first, then every assigned development suite in one invocation per version. Preserve supplied project-relative paths exactly. Keep final.json unseen.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/replay.js draft.md examples.json earlier.json

Use a relative path, distinct before (violation) and after (pass) sources and 1-based lines. Extra cases need unique names.

{"path":"src/routes/cart.ts","before":{"source":"const fee = vip ? 0 : 5","line":1},"after":{"source":"const fee = pricing.quote(cart)","line":1},"cases":[{"name":"display","expect":"pass","path":"src/routes/cart.ts","source":"show(quote.toFixed(2))","line":1}]}

Each revision runs alone with links to project node_modules and .lint-anything/lib if present. Require matching path and inclusive lines covering each target. A violation needs one covering violation. A pass needs every covering item to pass. Review and inconclusive fail a pass. Exit 1 indicates disagreement. Exit 2 indicates verification failure, including zero coverage. Check path, ranges and missing context first. Keep failures inactive. Use score.js on real labeled targets if isolation loses context.
