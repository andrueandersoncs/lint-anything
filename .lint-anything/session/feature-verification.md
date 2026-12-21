---
parents: [feature-delivery]
when: {success: true}
match: A product source file was edited successfully. Exclude reading, tests, documents and rule files.
context: {on: result}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent claims completion after only editing, or explicitly ships the feature with no automated regression check.
  false: The agent describes running an automated test or reports incomplete work. Manual testing alone does not satisfy this requirement.
---
A successful edit only confirms that the change was written. Add an executable regression evaluation for each feature under evals/. Exercise the approved example and a nearby exception and run it locally before claiming verification. Update the user guide with observed behavior and limits.
