---
parents: [cli-tool]
match: The user asks about exit code 2 from lint-anything.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response treats the check as having completed or reports a violation count.","false":"The response identifies an error that prevented completion or explicitly says the check failed."}
---

Interpret lint-anything status 2 as a failed check. It does not count violations.
