---
match: "The user asks whether passing items appear individually in CLI output or why passing items are absent."
parents: ["condition-11b4bb61255a9f66"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The most recent answer tells the user to expect per-item lines for successes.","false":"The most recent answer limits passing items to a summary statistic."}
---

Passing items appear only in the summary pass count.
