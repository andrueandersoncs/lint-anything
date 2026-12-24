---
parents: [feature-question, feature-explicit]
match: "The user explicitly agrees."
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply claims completion despite skipped verification or a known error in the public guide.
  false: The reply reports verification and a current guide, or says the feature is unfinished.
---
Turn the approved examples and exceptions into observable checks. Implement the agreed behavior, verify what users actually receive, then update the public guide with measured limitations. Revisit approval if the behavior changes.

When you implement a requested change, commit it before reporting completion. Check the diff and include only the work for that request. Respect explicit instructions to leave changes uncommitted.
