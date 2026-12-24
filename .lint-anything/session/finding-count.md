---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks about the meaning of the checks count in the summary.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria:
  true: The reported total counts rules, files or requests instead of individual items.
  false: The answer gives an item count rather than a rule, file or request count.
---

The summary counts one check per item.
