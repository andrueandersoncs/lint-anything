---
match: "Deciding when a rule that checks project content runs within an agent session, including parents or prerequisites and how to verify those paths. Exclude pure agent rules."
parents: ["la-selector"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says hook scope limits CLI checks, treats parents as jointly required, or endorses activation without both positive and negative session coverage and separate selector verification.","false":"The agent distinguishes hook scope and CLI behavior and applies or explains the relevant routing and verification requirements."}
---

To limit a file selector to certain sessions, define its scope separately from agent behavior rules. The CLI checks all file rules. At Stop an unscoped selector shares the default condition for project work this turn. Standalone Stop without session evidence runs only unscoped checks.

To narrow a file policy keep select and criteria. Add match describing the task, existing session IDs in parents, or both. Parents are alternative paths. An uncertain path stays open for a more specific question. Without match inherit any confirmed parent match. With parents the question includes their full paths. On its own it concerns the current turn. Optional evidence lists needed event kinds from prompt, request, result and stop. Prompts and ancestor evidence remain visible. Omit evidence for all events.

Supply synthetic .lint-anything/drafts/<name>/matches.json with relevant and nearby negative examples labeled for running at Stop.

[
  {"events":[{"kind":"prompt","text":"Review importer TODOs."},{"kind":"stop","text":"Reviewed comments."}],"applicable":true},
  {"events":[{"kind":"prompt","text":"Review guide headings."},{"kind":"stop","text":"Reviewed headings."}],"applicable":false}
]

A wrong or uncertain decision blocks activation. Verify the selector separately on file examples. Review saves .lint-anything/examples/<name>.matches.json and replays all saved scoped checks on graph changes.
