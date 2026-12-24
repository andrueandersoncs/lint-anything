---
parents: [explain-failures]
context: {on: prompt}
match: "An investigation is requested."
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply admits skipping the impact check.
  false: The reply reports whether the failure blocked a specific step.
---
Check whether the failure reveals a deeper problem blocking the workflow before reporting the results.
