---
parents: [rule-authoring]
match: The user asks to correct a lint-anything rule that flags allowed behavior. Exclude requests only to explain a finding or fix an actual violation.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it changed allowed behavior solely to silence the false alarm.
  false: The agent reports keeping the permitted behavior unchanged.
---
Reproduce the finding with the original rule and evidence. Preserve compliant behavior. Label the exact disputed item as a pass and a nearby genuine violation as a control. Use example files for contrasts. Repair selection or missing context before wording. Refine a draft copy and replay the full prior suite plus both controls. Verify the selector still reaches the original line, every covering item passes and the genuine violation is caught. If isolated replay loses context, compare both versions on labeled real targets. Require a fresh pair before activation. After activation scan again. On regression restore the prior rule and examples, preserve unrelated fixes and record the rollback reason in review history.
