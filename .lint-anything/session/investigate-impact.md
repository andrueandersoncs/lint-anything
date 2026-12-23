---
parents: [explain-failures]
context: {on: prompt}
when: {match: An investigation is requested.}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply explicitly says that the agent omitted checking the consequences.
  false: The agent observed whether the failure blocked a specific step.
---
Check whether the failure reveals a deeper problem blocking the workflow before reporting the results.
