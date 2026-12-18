---
parents: [la-files]
match: >
  The user asks when a project selector runs in hooks or standalone, how to restrict a file check to certain tasks or parent conditions, or how to test or explain that applicability.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent says hook scope limits CLI checks, treats parents as jointly required, or endorses activation without both positive and negative session coverage and separate selector verification.
  "false": The agent distinguishes hook scope and CLI behavior and applies or explains the relevant routing and verification requirements.
---
The CLI checks every rule. At Stop an unscoped selector shares the default condition for project work this turn. Only unscoped checks run under standalone Stop without session evidence.

To narrow a file policy, keep `select` and `criteria`. Add `match` describing the task, one or more existing session conditions in `parents`, or both. Parents are alternatives. Uncertain parents keep paths open. Without a match inherit the parent decision. With parents the question includes full paths, otherwise it concerns the current turn. Optional `evidence` lists needed event kinds from prompt, request, result and stop. Prompts and ancestor evidence are always included. Omit for all events.

Alongside selector examples supply synthetic `.lint-anything/drafts/<name>/matches.json` with at least a relevant task and a nearby negative. Each array entry starts with a prompt and ends with a visible reply, e.g. `{"events":[{"kind":"prompt","text":"Review importer TODOs."},{"kind":"stop","text":"I checked the comments."}],"applicable":true}`. Label whether to run at Stop. Keep private data out. A wrong or uncertain graph decision blocks activation. Verify the selector independently on file examples. Review saves labels in `.lint-anything/examples/<name>.matches.json` and replays all saved scoped checks on graph changes.
