---
# Source d3040d6 AGENTS.md 7-15
match: The user explicitly asks for a design, architecture plan or outline before implementation. Exclude requests for new functionality, coding and editing individual rules.
parents: ["dev-change"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply says the agent treated an unapproved proposal as an endorsed requirement.","false":"The answer says it separated approved decisions from proposals or verified the distinction in the design."}
---
For new capabilities obtain agreement on the proposed public guide before implementation. Before planning read the relevant exchanges in docs/design.md, the authority for scope and principles. Check docs/design-session.md for historical context only. Preserve decision wording and earlier sources when adding a correction. Distinguish endorsed decisions from proposals, including docs/automate-lint-rule-generation.html. README.md describes shipped behavior. Record measurements against acceptance criteria in evals/.
