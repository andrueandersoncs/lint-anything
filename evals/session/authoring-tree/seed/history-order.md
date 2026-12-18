---
parents: [history-learning]
match: The practice being learned requires completing one step before another action or claim.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The report describes a blind spot in the proposed rule. Omitting the required step bypasses the check.
  false: The report explicitly confirms a skipped prerequisite would trigger a finding when the later action is taken.
---
If A is required before B, check at B even when A never happened. Put evidence of A in both verdict criteria. Requiring A in an after guard would hide the omission. Distinguish attempts from success. Replay missing, failed, reversed and correctly ordered steps.
