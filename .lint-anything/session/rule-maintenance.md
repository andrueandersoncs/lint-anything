---
parents: [rule-authoring]
match: The user requests restructuring or consolidating overlapping lint-anything rules, including completing or rolling back an attempted merge.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it retired a distinct obligation solely because two rules shared a topic or trigger.
  false: The report says the distinct obligations stayed separate.
---
Share triggers via parents. Merge only equivalent scope, exceptions and obligations. Keep the established ID and every path and example. Compare coverage, timing and verdicts on both original suites and a fresh pair before retirement. Use review.js with merge for file rules or session consolidation for agent rules. Keep failed drafts inactive. On regression restore every original rule, example file and pending status, including retired ones. Preserve unrelated fixes. Record attempted changes, before and after verdicts, retained rules and any rollback reason in rule history, even if review never ran.
