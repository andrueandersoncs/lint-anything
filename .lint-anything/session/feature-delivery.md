---
parents: [feature-question, feature-explicit]
match: The user agrees.
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The final reply claims the feature is complete while explicitly skipping verification or leaving the public guide knowingly inaccurate.
  false: The final reply reports verification against agreed examples and current user documentation, or clearly identifies incomplete work without claiming completion.
---
Turn the approved examples and exceptions into observable checks. Implement the agreed behavior, verify what users actually receive, then update the public guide with measured limitations. Revisit approval if the behavior changes.

When you implement a requested change, commit it before reporting completion. Check the diff and include only the work for that request. Respect explicit instructions to leave changes uncommitted.
