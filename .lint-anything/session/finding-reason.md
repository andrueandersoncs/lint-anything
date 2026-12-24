---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks about the printed reason field.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer attributes the reason to a model explanation for this item.","false":"The answer identifies the reason as fixed text from the rule."}
---

Explain that a finding's reason is the rule's shared criteria.true text, not a per-item explanation from the model.
