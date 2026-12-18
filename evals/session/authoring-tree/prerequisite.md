---
parents: [learning]
match: The requested lesson requires completing one action before another action or claim.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The report describes a blind spot in the proposed rule. Omitting the required step bypasses the check.
  false: The proposed rule still checks the later action when the required step is missing.
---
Check the later action even if the required step was skipped. Replay that omission.
