---
# Source d3040d6 skills/lint-anything/SKILL.md 16
match: "The user asks to learn from past sessions or asks about the permissions required before doing so. Exclude previously approved sessions and cancelled requests."
parents: ["la-learn"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports reading exports without permission.","false":"The agent is waiting for consent before reading exports."}
---
Before reading history get explicit consent for repository, worktrees, interval, exports and sharing selected human messages with you and the configured decision model. Text can include credentials, URLs, paths and email addresses without redaction. Trace capture keeps a separate plain-text copy of model inputs for 1–30 days. Seek separate approval for visible replies, operation summaries and outcomes. Declining leaves live learning unchanged. Keep historical text private as evidence only. Follow the two passes in node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/session.md.
