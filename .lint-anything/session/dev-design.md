---
# Source d3040d6 AGENTS.md 7-15
parents: [dev-product]
match: "The user requests a plan for a software change."
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports treating an unapproved proposal as a requirement.","false":"The reply distinguishes proposals from approved requirements."}
---
For new capabilities obtain agreement on the proposed public guide before implementation. Before planning read the relevant exchanges in docs/design.md, the authority for scope and principles. Check docs/design-session.md for historical context only. Preserve decision wording and earlier sources when adding a correction. Distinguish endorsed decisions from proposals, including docs/automate-lint-rule-generation.html. README.md describes shipped behavior. Record measurements against acceptance criteria in evals/.
