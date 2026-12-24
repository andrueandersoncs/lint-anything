---
parents: [dev-design, dev-verify]
context: {on: prompt}
when: {event: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply reports hardcoding an example, duplicating a mechanism or claiming completion with unsupported harnesses.
  false: The reply reports verification across all harnesses or says the feature is unfinished.
---
Trace the existing path in docs/design.md and the code. Extend shared mechanisms in place. Express decisions through recursive context matching. The parent path establishes context. Each child asks only what remains open. Use examples in evaluations and check transfer to unfamiliar cases.

Plan, implement and test each feature across all harnesses, including Codex, Claude Code and Antigravity. Keep transport differences in the adapters. Distinguish adapter checks from live desktop and CLI trials.
