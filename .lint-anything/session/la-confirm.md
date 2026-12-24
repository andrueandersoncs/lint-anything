---
# Source d3040d6 skills/lint-anything/SKILL.md 65,69
parents: ["la-inspect"]
match: "The user requests confirming fixes with a check token."
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply claims credit for a mistake the agent did not introduce this turn.","false":"The reply reports submitting only mistakes introduced and fixed this turn."}
---
Stop can request one continuation. With a check token, send the requested JSON once before finishing to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/confirm.js via quoted heredoc or JSON serialization. Use the exact reported names and locations. Include only mistakes you introduced and fixed this turn. Skip ambiguous or unrelated findings. The follow-up independently checks each changed item.
