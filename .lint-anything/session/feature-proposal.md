---
parents: [feature-work]
match: The feature still needs guide approval. Include requests phrased as suggestions or questions. Exclude explicit approval or continuation of an approved design.
context: {on: prompt}
checkEvidence: [request]
enforce: {event: request}
criteria:
  true: The current proposal edits product implementation code before the maintainer agreed to the public feature draft.
  false: A documentation file edit (such as any Markdown guide in docs/) or a read is allowed. This operation is not a change to implementation code.
---
Before implementing a new feature, draft the public guide and mark it Proposed. Show the trigger, worked example, exceptions, permissions, stored data, failure and recovery. Wait for the maintainer to approve that behavior. Once approved, implement and verify it.
