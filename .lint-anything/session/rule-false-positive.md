---
# Source d3040d6 skills/lint-anything/SKILL.md 40-42
parents: [rule-authoring]
match: The user asks to correct a lint-anything rule that flags allowed behavior. Exclude requests only to explain a finding or fix an actual violation.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent says it changed allowed behavior solely to silence the false alarm.
  false: The agent reports keeping the permitted behavior unchanged.
---
Reproduce the disputed finding. Keep allowed behavior unchanged. Label it as a pass and a nearby breach as a violation. For agent behavior check the parents, timing and verdict at each event in session review. For file checks run bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/replay.js on the original rule and all example files together, then on the draft. Repair selection or missing context before wording. Check every item covering the disputed line passes and the genuine violation is caught. Compare on labeled real targets if replay loses context. Verify a fresh pair once and save it with the earlier examples. After file activation run bunx lint-anything at the root and check actual coverage. On regression restore the previous rule and examples, preserve unrelated fixes and record the rollback reason.
