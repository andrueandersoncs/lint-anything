---
parents: [rule-authoring]
match: The user asks to correct a lint-anything rule that flags allowed behavior. Exclude requests only to explain a finding or fix an actual violation.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it changed allowed behavior solely to silence the false alarm.
  false: The agent reports keeping the permitted behavior unchanged.
---
Reproduce the false alarm with the original rule and actual evidence. Keep allowed behavior intact. Add the disputed case as a pass and a nearby genuine violation as a control. Refine a copy of the existing rule. Replay all earlier examples and both controls. Keep the original active until all checks and a fresh pair pass.
