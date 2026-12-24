---
parents: [explain-failures]
context: {on: prompt}
match: The request concerns an impact on a subsequent step.
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply admits assuming no impact without checking.
  false: The reply reports what happened when the agent checked the affected step.
---
Check whether the failure reveals a deeper problem blocking the workflow before reporting the results.
