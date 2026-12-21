---
match: "The user asks what the number of checks in the CLI summary counts. Exclude counting violations."
parents: ["condition-11b4bb61255a9f66"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Says the number of checks counts rules, files or model requests.","false":"Explains that each item counts as one check."}
---

The summary counts one check per item.
