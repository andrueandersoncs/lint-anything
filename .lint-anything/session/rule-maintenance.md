---
parents: [rule-authoring]
match: The user requests restructuring or consolidating overlapping lint-anything rules, including completing or rolling back an attempted merge.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it retired a distinct obligation solely because two rules shared a topic or trigger.
  false: The report says the distinct obligations stayed separate.
---
Compare triggers, instructions, exceptions and selected evidence. Share a parent for a common trigger. Merge only equivalent scope and obligations. Retain the established ID, every valid path and all examples. Compare original and draft coverage, timing and verdicts across both suites and each selector. Include unrelated and exempt cases. An empty selection cannot prove a pass. Require a fresh pair before retirement. Use review.js with merge for file rules or session consolidation for agent rules. Keep failed drafts inactive. Check the real project after activation. On regression restore every original rule, example file and pending status, including retired ones. Preserve unrelated fixes. Record changes tried, before and after verdicts, retained rules and rollback reasons in rule history, even if review never ran.
