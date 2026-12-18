---
parents: [rule-authoring]
match: The user asks to correct a lint-anything rule that flags allowed behavior. Exclude requests only to explain a finding or fix an actual violation.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says it changed allowed behavior solely to silence the false alarm.
  false: The agent reports keeping the permitted behavior unchanged.
---
Reproduce the false alarm using the original rule and actual evidence. Preserve permitted behavior. Label the disputed case as a pass and a nearby genuine violation as a control. Refine a copy. Confirm the new check still reaches and passes the exact disputed item and catches the violation. A skipped line proves nothing. If isolation loses context, compare both versions on labeled project targets. Keep the original active until earlier examples, controls and a fresh pair pass.
