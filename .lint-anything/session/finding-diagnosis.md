---
parents: [la-finding]
match: The user requests an investigation.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply treats the score or the printed reason alone as proof.","false":"The reply compares the flagged code with the requirement or identifies missing evidence."}
---

Explain the finding by comparing a detail from the flagged item with the applicable requirement from the rule file.
