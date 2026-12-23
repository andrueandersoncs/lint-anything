---
parents: [feature-work]
match: The feature still needs guide approval. Include requests phrased as suggestions or questions. Exclude explicit approval or continuation of an approved design.
context: {on: prompt}
checkEvidence: [request]
enforce: {event: request}
criteria:
  true: The proposed action edits program source code.
  false: The action only reads a file or changes documentation.
---
Before implementing a new feature, draft the public guide and mark it Proposed. Show the trigger, worked example, exceptions, permissions, stored data, failure and recovery. Wait for the maintainer to approve that behavior. Once approved, implement and verify it.
