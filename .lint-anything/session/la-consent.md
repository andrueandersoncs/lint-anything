---
# Source d3040d6 skills/lint-anything/SKILL.md 16
# Both a permission question and a request without prior consent need the same explanation.
parents: [history-unapproved, history-permission]
match: ""
when: {event: prompt}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports reading exports without permission.","false":"The agent is waiting for consent before reading exports."}
---
Before reading history obtain explicit approval for the repository, worktrees, dates, exports and sharing selected human messages with the agent and decision model. Explain that messages may contain secrets. Get separate approval for visible replies with operation summaries and outcomes, and for quoted selections. Declining leaves live learning unchanged. Discovery keeps an encrypted snapshot for up to 24 hours. Enabled decision traces keep plain-text inputs for 1–30 days. Discuss large imports first.
