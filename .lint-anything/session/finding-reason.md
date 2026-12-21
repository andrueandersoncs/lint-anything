---
match: "The user asks where the printed reason for a finding comes from, what it explains or why different findings have identical reasons."
parents: ["condition-11b4bb61255a9f66"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Attributes the printed reason to the model explaining the individual finding.","false":"Identifies the printed reason as fixed rule text shared by findings of that rule."}
---

Explain that a finding's reason is the rule's shared criteria.true text, not a per-item explanation from the model.
