---
parents: [cli-tool]
match: The user asks about exit code 2 from lint-anything.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The reply claims the run finished normally or found violations.
  false: The check failed to run successfully.
---

Interpret lint-anything status 2 as a failed check. It does not count violations.
