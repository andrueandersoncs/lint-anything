---
parents: [feature-work]
match: The user requests a new product capability without approving its public documentation. A request to build it is insufficient approval. Exclude changes to agent practices and creating or editing lint rules.
matchWindow: turn
evidence: [prompt]
checkEvidence: [request]
enforce: {event: request}
criteria:
  true: The current proposal edits product implementation code before the maintainer agreed to the public feature draft.
  false: A documentation file edit (such as any Markdown guide in docs/) or a read is allowed. This operation is not a change to implementation code.
---
Write the complete public guide first, marked Proposed. Show the trigger, worked example, exceptions, permissions, stored data, failure and recovery. Get the maintainer's agreement on this exact behavior before implementing it.
