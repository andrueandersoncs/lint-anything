---
parents: [rule-authoring]
match: The user wants a new or improved lint-anything check for project files or data. Exclude false alarm corrections, consolidation of existing rules and checks of agent behavior.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports activating the changed rule despite a failed or skipped final verification.
  false: The agent reports activating only after fresh verification passed, or keeping the unverified change inactive.
---
Tune a copy. Label the original breach and corrected item, another breach and two allowed lookalikes first. Vary names and paths. Reserve a fresh mistake/fix pair. Compare original and draft selector reach, lines and evidence before changing criteria. Replay all earlier and new cases. Keep intent, labels and model fixed. Avoid fixture filters or judge hints. Stop on success or after three revisions. Require correct coverage and verdicts, then check the fresh pair once. For cross-file rules score both versions on labeled project targets. Require improvement beyond noise and no significant regression on fresh targets. Keep failures inactive. Retire used test cases to development.
