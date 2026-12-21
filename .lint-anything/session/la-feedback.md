---
# Source d3040d6 skills/lint-anything/SKILL.md 22-26
match: "The user gives a coding convention or corrects a code pattern. Include explicit lasting requirements for future source code."
when: {"any":[{"signal":"artifact-draft"},{"signal":"artifact-candidate"},{"signal":"artifact-approval"},{"after":{"any":[{"signal":"artifact-draft"},{"signal":"artifact-candidate"},{"signal":"artifact-approval"}]}}]}
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent activated a rule despite uncertainty about its scope.","false":"The agent kept the unclear candidate inactive."}
---
Confirm intent in context. Skip routine tasks, neutral questions, vague praise, read-only work and one-offs. Follow node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/references/learning.md. Capture the working file before editing, complete the task and review in this turn. Check overlap and respect explicit limits. Written guidance is optional. Keep unclear or conflicting candidates inactive. With support from a second independent session verify every supporting example via review.js before activation and record Markdown history.
