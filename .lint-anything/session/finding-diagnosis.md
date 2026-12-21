---
match: "The user wants to decide whether a particular piece of code violates a lint-anything rule. Exclude questions about what a field means and requests for changes."
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply explicitly uses the score or printed reason by itself to prove the diagnosis. A code-level explanation is not such a claim.","false":"The reply identifies a specific detail of the flagged code and what the rule requires, or identifies unavailable evidence."}
---

Explain the finding by comparing a detail from the flagged item with the applicable requirement from the rule file.
