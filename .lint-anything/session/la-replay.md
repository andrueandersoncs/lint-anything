---
# Source d3040d6 skills/lint-anything/SKILL.md 54-63
match: The user explicitly requests replaying examples against a draft rule or help with the replay helper. Exclude general authoring and replay of a conversation.
parents: ["la-author"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims that zero selected items proves success.","false":"The response identifies missing coverage as a verification failure."}
---
Treat zero selected items or missed target lines as verification failures. A successful check requires coverage.

From the Git root run bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/replay.js <draft.md> <examples.json> [more.json ...] with all example files in one invocation. Keep earlier pairs. Each suite has this shape.
{"path":"src/a.ts","before":{"source":"<violation>","line":1},"after":{"source":"<pass>","line":1},"cases":[{"name":"<unique>","expect":"pass","path":"src/b.ts","source":"<allowed>","line":1}]}
Use relative paths and 1-based lines. Extra cases can expect pass or violation. Each revision runs alone in a temporary directory linked to node_modules and .lint-anything/lib. Require a covering violation for a breach and every covering item passing for a pass. Exit 1 means mismatch including uncertainty on allowed code. Exit 2 means verification failure.
