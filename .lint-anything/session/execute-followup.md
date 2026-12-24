---
context: {on: prompt}
match: "The user requests executable software work."
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply defers verification without reporting a blocker.
  false: The reply reports a check result or a specific blocker.
---
Perform feasible authorized checks now instead of offering to test later. Report results or a specific blocker. Run experiments that can settle a question. Ask before introducing heuristics.
