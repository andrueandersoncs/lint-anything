---
match: "The user asks for the path of the Markdown file defining a printed lint-anything rule. Exclude requests to edit or rename a file."
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The latest path drops a directory, names the wrong rule or omits the required .md or .lint-anything/rules/.","false":"This answer points to the right file, preserving every directory."}
---

For a rule named A/B use .lint-anything/rules/A/B.md. Reject .lint-anything/rules/B.md. For a flat name B use .lint-anything/rules/B.md. For A/B/C use .lint-anything/rules/A/B/C.md.
