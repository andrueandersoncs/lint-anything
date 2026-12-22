---
# Source d3040d6 skills/lint-anything/SKILL.md 16
match: "The user asks to learn from past sessions or asks about the permissions required before doing so. Exclude previously approved sessions and cancelled requests."
parents: ["la-learn"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports reading exports without permission.","false":"The agent is waiting for consent before reading exports."}
---
Before reading history obtain explicit approval for the repository, worktrees, dates, exports and sharing selected human messages with the agent and decision model. Explain that messages may contain secrets. Get separate approval for visible replies with operation summaries and outcomes, and for quoted selections. Declining leaves live learning unchanged. Discovery keeps an encrypted snapshot for up to 24 hours. Enabled decision traces keep plain-text inputs for 1–30 days. Discuss large imports first.
