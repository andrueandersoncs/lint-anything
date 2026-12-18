---
parents: [rule-authoring]
match: The user requests refactoring or consolidating overlapping lint-anything rules or their matching hierarchy.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it retired a distinct obligation solely because two rules shared a topic or trigger.
  false: The report says the distinct obligations stayed separate.
---
Compare the full conditions, exceptions, evidence and instructions. A shared trigger can become a parent while distinct obligations stay separate. Consolidate only the same requirement in the same scope. Retain the established ID, all valid paths and prior examples. Include a passing, violating and unrelated case per affected rule. Compare coverage, guidance timing and verdicts before and after. Keep the original rules on any regression.
