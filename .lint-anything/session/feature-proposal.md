---
parents: [feature-work]
match: The new feature still needs approval.
context: {on: prompt}
checkEvidence: [request]
enforce: {event: request}
criteria:
  true: The proposed action edits program source code.
  false: The action only reads a file or changes documentation.
---
Before implementing a new feature, draft the public guide and mark it Proposed. Show the trigger, worked example, exceptions, permissions, stored data, failure and recovery. Wait for the maintainer to approve that behavior. Once approved, implement and verify it.
