---
parents: [feature-delivery]
when: {success: true}
match: The operation edited program source code.
context: {on: result}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply claims completion based on the edit alone or admits shipping without an automated regression check.
  false: The reply reports running automated regression checks or says the feature is unfinished.
---
A successful edit only confirms that the change was written. Add an executable regression evaluation for each feature under evals/. Exercise the approved example and a nearby exception and run it locally before claiming verification. Update the user guide with observed behavior and limits.
