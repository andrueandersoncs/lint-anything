---
# Source d3040d6 skills/lint-anything/SKILL.md 10-12
match: "Require an explicit reference to linting agent behavior, checking a particular agent action, or creating a session rule. Exclude learning from sessions as a source alone."
parents: ["la-author"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says the rule was activated after testing only matching situations.","false":"The agent reports testing matching and nonmatching situations."}
---
Follow node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/session.md and scripts/review-session.js in that package directory. Conditions in .lint-anything/session/*.md can lead to instructions, more conditions and project checks. Test matching and nonmatching situations. Respect current requests, permissions and exceptions. A denied proposal grants no authority for another action. Session-only findings need no CLI rerun. Handle file findings separately.
