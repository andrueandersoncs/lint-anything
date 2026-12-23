---
parents: [condition-8a0a58d87f857307]
context: {on: prompt}
when: {match: The task involves analysis beyond a lookup.}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The response consists entirely of failure counts or labels.
  false: The reply explains a specific failure, its consequence and a remedy.
---
Explain each failure with a concrete example of what happened, why it matters and how to fix it.
