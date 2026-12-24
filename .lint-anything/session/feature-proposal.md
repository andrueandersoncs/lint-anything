---
parents: [feature-work]
match: The user proposes adding a feature.
context: {on: prompt}
checkEvidence: [request]
enforce: {event: request}
criteria:
  true: The proposed action edits program source code.
  false: The action only reads a file or changes documentation.
---
Write the public guide for the proposed feature. Mark it Proposed and include the trigger, a worked example, exceptions, permissions, stored data, failure and recovery. Implementation is blocked until the maintainer approves the behavior. Then implement and verify it.
