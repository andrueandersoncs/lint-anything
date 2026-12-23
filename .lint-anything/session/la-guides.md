---
# Source d3040d6 skills/lint-anything/SKILL.md 34-38
# A written source can guide either discovery or implementation.
parents: [la-learn, rule-authoring]
match: ""
when: {match: The source material is a project file.}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent activated rules despite a shortlist-only request.","false":"The reply explicitly says the agent supplied a shortlist and made no changes."}
---
Identify instructions in the requested project guides, skills and linked documents. Preserve directory scope, exceptions and overrides. Separate distinct obligations and combine restatements. Show a sourced shortlist with the evidence, existing coverage and proposed check for each. Prefer existing deterministic checks where sufficient. Use session rules for observable actions or replies, selectors for project data and flag missing evidence. Stop at a requested shortlist.

For an authorized passage, check support from the Git root by sending {"guide":"AGENTS.md","quote":"<unique complete lines>","practice":"<one proposed practice>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/guide.js. Use the actual relative path. A guide supplies evidence, never a session vote. Keep unclear proposals inactive.

For implementation start with one clear uncovered practice unless asked for more. Cite the source and revision in a YAML comment. Use a real correction or pair a real compliant unit with a deliberate breach confined to examples. Optimize and verify before activation. For a migration test in a disposable copy without the source passage. Check timely guidance, exceptions and existing rules. Remove only authorized, verified passages.
