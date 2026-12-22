---
match: "Locate the Markdown file for a specific rule in a lint-anything finding. Require a request for its file path. Exclude other tools, diagnosis alone and file changes."
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The latest path drops a directory, names the wrong rule or omits the required .md or .lint-anything/rules/.","false":"This answer points to the right file, preserving every directory."}
---

For a rule named A/B use .lint-anything/rules/A/B.md. Reject .lint-anything/rules/B.md. For a flat name B use .lint-anything/rules/B.md. For A/B/C use .lint-anything/rules/A/B/C.md.
