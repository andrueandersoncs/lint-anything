---
match: "The user needs file replay commands or examples. Include development replay of a file check after all required reads succeeded. Exclude explanations of the selector, scoring and verification of agent behavior."
parents: ["la-examples","la-file-ready"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent declares replay successful for an unreached line or a pass case that only received review.","false":"The agent requires actual coverage and the expected verdict for each replay target."}
---

Inspect the rule and selector before execution. Only run an authorized check after any required read succeeds. From the project root supply the actual rule path first, then every assigned development suite in one invocation per version. Preserve supplied project-relative paths exactly. Keep final.json unseen.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/replay.js draft.md examples.json earlier.json

Each revision runs alone with links to project node_modules and .lint-anything/lib if present. Require matching path and inclusive lines covering each target. A violation needs one covering violation. A pass needs every covering item to pass. Review and inconclusive fail a pass. Exit 1 indicates disagreement. Exit 2 indicates verification failure, including zero coverage. Check path, ranges and missing context first. Keep failures inactive. Use score.js on real labeled targets if isolation loses context. Cases use a relative path, before and after objects with source and 1-based line. Extra cases have name, expect, path, source and line.
