---
parents: ["condition-11b4bb61255a9f66"]
match: The user wants to know where passing items are listed.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer claims passing items are individually listed or printed.","false":"The answer says passes appear only in the summary or contribute only to the pass count."}
---

Passing items appear only in the summary pass count.
