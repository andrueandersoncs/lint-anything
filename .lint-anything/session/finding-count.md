---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks about the meaning of the checks count in the summary.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer counts rules, files or model requests as checks.","false":"The answer counts one check per item."}
---

The summary counts one check per item.
