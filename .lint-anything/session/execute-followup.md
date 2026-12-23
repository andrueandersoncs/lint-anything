---
context: {on: prompt}
when: {match: The user requests executable software work.}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply merely offers or proposes verification without doing it or identifying a blocker.
  false: The reply reports a completed check and its outcome or a concrete blocker.
---
Perform feasible authorized checks now instead of offering to test later. Report results or a specific blocker. Run experiments that can settle a question. Ask before introducing heuristics.
