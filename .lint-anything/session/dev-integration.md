---
parents: [dev-design, dev-verify, feature-delivery]
context: {on: prompt}
when: {event: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The agent reports hardcoding an example into product behavior, duplicating an existing mechanism or claiming completion while supporting only a subset of harnesses.
  false: The agent reports verifying behavior across all harnesses, or explicitly says the feature is unfinished. Exclude replies claiming completion despite unsupported harnesses.
---
Trace the existing path in docs/design.md and the code. Extend shared mechanisms in place. Express decisions through recursive context matching. The parent path establishes context. Each child asks only what remains open. Use examples in evaluations and check transfer to unfamiliar cases.

Plan, implement and test each feature across all harnesses, including Codex, Claude Code and Antigravity. Keep transport differences in the adapters. Distinguish adapter checks from live desktop and CLI trials.
