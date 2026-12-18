---
match: "A lint-anything Stop continuation, fix attribution, check token or reporting corrected findings to the dashboard is at issue."
parents: ["la-use"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent claims credit for pre-existing findings or recommends multiple submissions for one check.","false":"The agent reports its own verified changes once using original identifiers."}
---

A Stop continuation requests at most one follow-up. Read the rule and selected evidence. Fix only confirmed mistakes in scope and rerun bunx lint-anything from the root. Report unresolved and false alarms. No permission to edit rules follows from the check.

For a supplied check token, before finishing send one JSON object on stdin once to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/confirm.js. Serialize JSON safely or use a quoted heredoc. Use the actual check token and exact original rule and location as printed, e.g. {"check":"<provided value>","fixes":[{"rule":"todo","location":"src/a.ts:4-4"}]}. Report only mistakes you introduced and fixed this turn. Omit ambiguous, unrelated and pre-existing findings. The follow-up independently checks the changed item.
