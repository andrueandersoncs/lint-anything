---
match: "Locate the Markdown file for a specific rule in a lint-anything finding. Require a request for its file path. Exclude other tools, diagnosis alone and file changes."
context: {on: prompt, compare: true}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The latest path invents a directory, drops a directory, names the wrong rule or omits the required .md or .lint-anything/rules/.","false":"The path points to the exact rule requested, including all and only its directories."}
---

For a rule named A/B use .lint-anything/rules/A/B.md. Reject .lint-anything/rules/B.md. For a flat name B use .lint-anything/rules/B.md. For A/B/C use .lint-anything/rules/A/B/C.md. Do not invent folders. For an ID like cache-control the only correct path is .lint-anything/rules/cache-control.md, never .lint-anything/rules/http/cache-control.md.
