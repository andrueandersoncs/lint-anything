---
# Source d3040d6 skills/lint-anything/SKILL.md 40-42
parents: [rule-authoring]
match: An erroneous finding contradicted an existing allowance.
context: {on: prompt, compare: true}
enforce: {event: stop}
criteria:
  true: The reply reports changing the permitted behavior in the prompt solely to silence the finding.
  false: The reply reports preserving the permitted behavior in the prompt.
---
Reproduce the disputed finding. Keep allowed behavior unchanged. Label it as a pass and a nearby breach as a violation. For agent behavior check the parents, timing and verdict at each event in session review. For file checks run bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/replay.js on the original rule and all example files together, then on the draft. Repair selection or missing context before wording. Check every item covering the disputed line passes and the genuine violation is caught. Compare on labeled real targets if replay loses context. Verify a fresh pair once and save it with the earlier examples. After file activation run bunx lint-anything at the root and check actual coverage. On regression restore the previous rule and examples, preserve unrelated fixes and record the rollback reason.
