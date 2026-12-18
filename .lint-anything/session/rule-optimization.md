---
parents: [rule-authoring]
match: The user wants a new or improved lint-anything check for project files or data. Exclude false alarm corrections, consolidation of existing rules and checks of agent behavior.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports activating the changed rule despite a failed or skipped final verification.
  false: The agent reports activating only after fresh verification passed, or keeping the unverified change inactive.
---
Tune a copy. Label the actual breach, corrected item, a different violation and two allowed lookalikes first. Vary names and paths. Reserve a fresh mistake/fix pair. Compare original and draft on every development case after each edit. Check actual selector reach, paths, line ranges and evidence before changing criteria. Missing coverage cannot pass. Every item covering a compliant line must pass. Keep intent, labels and model fixed. Avoid fixture filters and hints to the judge. Stop on success or after three revisions. Check the chosen draft on the fresh pair once. For cross-file rules score labeled project targets. Require improvement beyond noise and no significant regression on fresh targets. Keep failures inactive. Move used tests into development. Report counts, synthetic cases, remaining findings and an allowed case.
