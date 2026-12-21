---
# Source d3040d6 skills/lint-anything/SKILL.md 44-52
match: "The user explicitly requests a lint-anything rule that checks project files or code. Include creating, optimizing, activating or repairing a file rule. Exclude migrating written instructions to session rules. Exclude session-only rules, explaining a finding and just replaying examples."
parents: ["la-author"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports activating a draft that failed verification.","false":"The agent reports keeping the failed draft inactive."}
---
Use the configured model. Follow node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/learning.md for review.js and history. Emit relative path and 1-based lines. Replay all supporting examples. Keep drafts and synthetic examples out of working sources. For real targets see references/tuning.md. After successful verification store Markdown under .lint-anything/rules/ and safe examples with the fresh pair under .lint-anything/examples/. Run bunx lint-anything and inspect coverage. On a failed scan or confirmed false alarm restore the prior files and return the change to drafts. Preserve unrelated work.
