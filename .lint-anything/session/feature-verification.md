---
parents: [feature-delivery]
when: {any: [{success: true}, {after: {success: true}}]}
match: The approved feature implementation has just been edited successfully and needs verification. Reading files, planning, and editing the guide alone do not count.
matchWindow: turn
evidence: [prompt, request, result]
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The final response presents the feature as verified based solely on a successful edit.
  false: The agent reports actual behavior checks or clearly says the feature is unverified.
---
A successful edit only confirms that the change was written. Exercise the approved example and a nearby exception before claiming verification. Update the user guide with observed behavior and limits.
