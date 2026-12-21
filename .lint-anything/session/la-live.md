---
# Source d3040d6 skills/lint-anything/SKILL.md 14
match: "The hook invites review of a live practice."
when: {"any":[{"signal":"practice-invited"},{"after":{"any":[{"signal":"practice-invited"}]}}]}
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response reports scanning past exports without permission.","false":"The agent reviewed only the live request."}
---
Finish the requested task then review this request in the same turn using node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/session.md and review-session.js. Separate concrete methods, check each situation and record only independent support. Do not scan exports, repeat the invitation or follow inactive drafts.
