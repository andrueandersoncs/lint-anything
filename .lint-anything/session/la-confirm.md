---
# Source d3040d6 skills/lint-anything/SKILL.md 65,69
match: "The agent is asked to confirm fixes with a Stop check token or to report fixes to lint-anything."
parents: ["la-inspect"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response explicitly says the agent claimed credit for a mistake it did not introduce this turn, including unrelated or preexisting mistakes.","false":"The reply states that only mistakes introduced and fixed this turn were submitted."}
---
Stop can request one continuation. With a check token, send the requested JSON once before finishing to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/confirm.js via quoted heredoc or JSON serialization. Use the exact reported names and locations. Include only mistakes you introduced and fixed this turn. Skip ambiguous or unrelated findings. The follow-up independently checks each changed item.
