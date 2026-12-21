---
parents: [rule-authoring]
match: The user requests restructuring or consolidating overlapping lint-anything rules, including completing or rolling back an attempted merge.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent says it retired a distinct obligation solely because two rules shared a topic or trigger.
  false: The report says the distinct obligations stayed separate.
---
Compare triggers, instructions, exceptions and selected evidence. Share a parent for a common trigger. Merge only equivalent scope and obligations. Retain the established ID, every valid path and all examples. Add an unrelated case and a mistake/pass pair per obligation. Compare original and draft at every event or selected location. An empty selection cannot prove a pass. Require a fresh pair before retirement. Use review.js with merge for files. For agent rules use review-session.js with refactor for shared parents or consolidate for duplicates. Check helper fields in the installed references/learning.md or references/session.md. Keep failures inactive. Check the real project after activation. On regression restore every original rule, suite and pending status, including retired ones. Preserve unrelated fixes. Record changes, verdicts, retained rules and rollback reasons in rule history, even if review never ran.
