---
parents: ["condition-11b4bb61255a9f66"]
match: The user asks about the meaning of the checks count in the summary.
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply counts rules, files or model requests as the unit of measurement instead of individual items.","false":"The answer identifies individual items as the units counted, rather than files, rules or requests."}
---

The summary counts one check per item.
