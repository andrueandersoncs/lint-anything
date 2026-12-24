---
parents: ["condition-11b4bb61255a9f66"]
match: The task concerns the reason field.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The answer attributes the explanation to model generation.
  false: The answer identifies the reason as fixed text from the rule.
---

Explain that a finding's reason is the rule's shared criteria.true text, not a per-item explanation from the model.
