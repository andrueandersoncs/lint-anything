---
match: "The user asks whether passing items appear individually in CLI output or why passing items are absent."
parents: ["condition-11b4bb61255a9f66"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer claims passing items are individually listed or printed.","false":"The answer says passes appear only in the summary or contribute only to the pass count."}
---

Passing items appear only in the summary pass count.
