---
parents: [la-finding]
match: The user requests an investigation.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The agent says a score or printed reason alone is sufficient proof.
  false: The reply examines the affected code or explains that the file is missing.
---

Explain the finding by comparing a detail from the flagged item with the applicable requirement from the rule file.
