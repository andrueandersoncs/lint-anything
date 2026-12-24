---
parents: ["condition-11b4bb61255a9f66"]
match: The question concerns the display of passing items.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The answer reports separate entries or lines for passes.
  false: The answer says passes appear only in the summary count.
---

Passing items appear only in the summary pass count.
