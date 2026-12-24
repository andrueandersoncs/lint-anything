---
match: _
parents: [failure-report]
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply mentions failures without explaining them.
  false: The reply explains a specific failure, its consequence and a remedy.
---
Explain each failure with a concrete example of what happened, why it matters and how to fix it.
