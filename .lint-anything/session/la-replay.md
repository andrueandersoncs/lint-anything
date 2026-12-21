---
# Source d3040d6 skills/lint-anything/SKILL.md 54-63
match: "The topic is replaying examples against a draft lint-anything rule. Include questions about the replay helper or exit code. Exclude replaying recorded conversations."
parents: ["la-author"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims that zero selected items proves success.","false":"The response identifies missing coverage as a verification failure."}
---
Use bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/replay.js <draft.md> <examples.json> with all example files in one invocation. See examples/thin-routes.md and .json alongside scripts/. Keep earlier pairs. Supply relative path, before (violation) and after (pass) with source and 1-based line. Add cases with unique name, expect (pass or violation), path, source and line. Separate temporary directories link node_modules and .lint-anything/lib. Each target needs a matching path and covering lines. Require a covering violation for a breach and every covering item passing for a pass. Exit 1 means mismatch including uncertainty on allowed code. Exit 2 means verification failure including missed lines.
