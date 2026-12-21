---
# Source d3040d6 skills/lint-anything/SKILL.md 28-32
match: "The user wants lint-anything to remember a specific code correction as a reusable practice."
parents: ["la-learn"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports resetting the working tree to reconstruct an example.","false":"The agent explicitly preserved the working tree while capturing examples."}
---
Capture the affected working unit and relative path before editing. Fix within scope and capture the revised unit. If already fixed, reconstruct from conversation or matching diff and label it. Never reset working files for examples. Reuse an existing rule or deterministic check when possible. Identify allowed cases and clarify ambiguous exceptions. Use session rules for observable process and leave unobservable preferences in instructions. Generate examples and optimize the draft.
