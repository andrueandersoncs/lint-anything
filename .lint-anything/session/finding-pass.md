---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks where passing items are listed.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer says individual passing items are listed.","false":"The answer says passes appear only in the summary count."}
---

Passing items appear only in the summary pass count.
