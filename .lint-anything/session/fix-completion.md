---
when: {event: prompt}
parents: [fix-direct, fix-omitted]
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply reports unresolved failures without a blocker.
  false: The reply explains why the remaining issues are blocked or confirms full resolution.
---
For each requested fix, trace any remaining failure to its cause and repair it. Rerun the failing checks. If progress is blocked, identify the obstacle and which failures it prevents you from resolving.
