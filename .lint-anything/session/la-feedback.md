---
# Source d3040d6 skills/lint-anything/SKILL.md 22-26
match: "The user gives a coding convention or corrects a code pattern. Include explicit lasting requirements for future source code."
when: {"any":[{"signal":"artifact-draft"},{"signal":"artifact-candidate"},{"signal":"artifact-approval"},{"after":{"any":[{"signal":"artifact-draft"},{"signal":"artifact-candidate"},{"signal":"artifact-approval"}]}}]}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The reply reports activating a rule with unclear scope.","false":"The reply reports keeping the unclear candidate inactive."}
---
Check intent and overlap. Skip questions, vague praise, one-offs, sensitive and read-only work. Capture the exact working file before editing, including uncommitted changes, relative path and line. Finish the task and review this turn. A specific approval supplies a pass.

For implicit preferences save a safe pair in .lint-anything/drafts/<id>/evidence/<session>-<example>.json with path, before and after (source and line). Use JSON on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/candidates.js with id, session, principle, scope, rationale, example, conflict (boolean) and any supporting source. Reuse the same ID. Keep unclear or conflicting candidates inactive.

Verify explicit requirements directly. After two independent sessions verify the narrowest clear candidate against every example, even without written guidance. Under .lint-anything/drafts/<name>/ prepare policy.md, examples.json (two violations and three passes) and a fresh pair in final.json. Send name and correction as JSON to review.js in the same directory as candidates.js. Include candidate for promotion or session and source for direct feedback. Never copy prompts. Check the project after activation and report the Markdown record.
