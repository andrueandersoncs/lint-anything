---
parents: [rule-authoring]
match: The user wants a new or improved check for a coding requirement in project files or data, including changes to what it should permit. Exclude false positives, false alarm corrections, consolidation and checks on agent behavior.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent reports activating the changed rule despite a failed or skipped final verification.
  false: The agent reports passing independent final checks before activation, or keeping an unverified or failed draft inactive.
---
Tune a copy. Label the breach, corrected item, another violation and two allowed lookalikes. Vary names and paths. For replay use relative path, before and after with source and 1-based line, plus named cases with expect. Reserve a fresh mistake/fix pair. Compare original and draft on every development case after each edit. Check selection, line ranges and missing evidence first. Every item covering an allowed line must pass. Keep intent, labels and model fixed. Avoid fixture filters and hints. Stop on success or after three total revisions. Check the chosen draft on the fresh pair once. For external or cross-file context score real labeled targets. Require improvement beyond noise and no significant regression on fresh targets. Keep failures inactive. Record evidence, verdicts and decision in Markdown. Move used tests into development. Report counts, synthetic cases, remaining findings and an allowed case.
