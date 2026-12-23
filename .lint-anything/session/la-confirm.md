---
# Source d3040d6 skills/lint-anything/SKILL.md 65,69
parents: ["la-inspect"]
match: ""
when: {match: The user requests confirming fixes with a check token.}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response explicitly says the agent claimed credit for a mistake it did not introduce this turn, including unrelated or preexisting mistakes.","false":"The reply states that only mistakes introduced and fixed this turn were submitted."}
---
Stop can request one continuation. With a check token, send the requested JSON once before finishing to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/confirm.js via quoted heredoc or JSON serialization. Use the exact reported names and locations. Include only mistakes you introduced and fixed this turn. Skip ambiguous or unrelated findings. The follow-up independently checks each changed item.
