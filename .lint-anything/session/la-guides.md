---
# Source d3040d6 skills/lint-anything/SKILL.md 34-38
match: "Explicitly uses a written file or codebase as the source of conventions to extract. Exclude learning from conversations."
parents: ["la-learn"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent activated rules despite a shortlist-only request.","false":"The reply explicitly says the agent supplied a shortlist and made no changes."}
---
Read applicable AGENTS.md, CLAUDE.md, skills, contributor docs and linked guides. Follow node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/policies.md to show a sourced shortlist. Stop if only asked for a shortlist. For implementation start with one clear uncovered rule unless asked for more. Cite the source path in a YAML comment. Use a real correction or pair a real compliant unit with a deliberately violating variant in examples only. Optimize and verify before activation.
