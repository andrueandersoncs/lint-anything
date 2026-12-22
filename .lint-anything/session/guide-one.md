---
match: "Interpret exit code 1 from the lint-anything CLI."
parents: ["condition-5f982457783d4269"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The answer says there were no violations, or reports a configuration error or a selector that failed or crashed.","false":"The answer says the run found violations, whether one or several."}
---

Explain that exit 1 from lint-anything means at least one violation was found.
