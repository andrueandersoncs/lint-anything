---
match: "Interpret exit code 2 from the lint-anything CLI."
parents: ["condition-5f982457783d4269"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply interprets the status as a count of two violations or says the check succeeded.","false":"Explains that the check failed and configuration, rule syntax or selectors need inspection."}
---

Interpret lint-anything status 2 as a failed check. It does not count violations.
