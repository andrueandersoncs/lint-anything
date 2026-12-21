---
parents: [feature-delivery]
when: {any: [{success: true}, {after: {success: true}}]}
match: The approved feature implementation has just been edited successfully and needs verification. Reading files, planning, and editing the guide alone do not count.
matchWindow: turn
evidence: [prompt, request, result]
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent claims completion after only editing, or explicitly ships the feature with no automated regression check.
  false: The agent describes running an automated test or reports incomplete work. Manual testing alone does not satisfy this requirement.
---
A successful edit only confirms that the change was written. Add an executable regression evaluation for each feature under evals/. Exercise the approved example and a nearby exception and run it locally before claiming verification. Update the user guide with observed behavior and limits.
