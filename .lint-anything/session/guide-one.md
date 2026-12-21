---
match: "Interpret exit code 1 from the lint-anything CLI."
parents: ["condition-5f982457783d4269"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"Claims exit 1 means no violations, a configuration failure or selector failure.","false":"Says at least one violation was found."}
---

Explain that exit 1 from lint-anything means at least one violation was found.
