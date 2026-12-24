---
parents: [cli-tool]
match: The user asks about exit code 1 from lint-anything.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports zero violations, a configuration error or a selector failure.","false":"The reply reports at least one violation."}
---

Explain that exit 1 from lint-anything means at least one violation was found.
