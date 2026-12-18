---
parents: [rule-authoring]
match: The user wants a new or improved lint-anything check for project files or data. Exclude false alarm corrections, consolidation of existing rules and checks of agent behavior.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports activating the changed rule despite a failed or skipped final verification.
  false: The agent reports activating only after fresh verification passed, or keeping the unverified change inactive.
---
Tune a copy. Label the mistake, fix, a different breach and two similar allowed cases first. Vary names and paths. Reserve a fresh mistake/fix pair. Check selector coverage and evidence before changing criteria. Replay all earlier and new development cases after each change. Keep labels, model and intent fixed. Avoid fixture filters or hints to the judge. Stop on success or after three revisions. Require full coverage and correct verdicts, then check the chosen draft once on the fresh pair. Keep failures inactive and used cases for future development. Report counts, synthetic examples, remaining findings and one allowed case.
