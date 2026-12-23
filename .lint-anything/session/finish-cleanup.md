---
match: ""
parents: [finish-obsolete, finish-deferred]
when: {event: prompt}
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The final response only catalogs or defers requested actionable work without carrying any out or explaining a specific blocker.
  false: The final response reports concrete changes or verification, or identifies a specific dependency, compatibility risk or permission limit preventing action.
---
Carry out identified work within the requested scope and verify it. Preserve compatibility where callers still depend on it. Explain concrete blockers for unfinished changes.
