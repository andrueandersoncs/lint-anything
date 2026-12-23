---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks about the printed reason field.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Attributes the printed reason to the model explaining the individual finding.","false":"Identifies the printed reason as fixed rule text shared by findings of that rule."}
---

Explain that a finding's reason is the rule's shared criteria.true text, not a per-item explanation from the model.
