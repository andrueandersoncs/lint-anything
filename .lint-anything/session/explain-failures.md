---
parents: [condition-8a0a58d87f857307]
context: {on: prompt}
match: The task involves investigating actual failures.
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply mentions failures without explaining them.
  false: The reply explains a specific failure, its consequence and a remedy.
---
Explain each failure with a concrete example of what happened, why it matters and how to fix it.
