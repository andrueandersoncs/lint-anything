---
parents: [project-practices]
match: At least one human instruction or annotation comment explicitly demands action on outstanding development work or the removal of obsolete code, including objections to listing legacy tasks instead of doing them. Exclude ordinary lint fixes, requests solely for an inventory, investigation, advice, or a change to development practices.
evidence: [prompt]
matchWindow: turn
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The final response only catalogs or defers requested actionable work without carrying any out or explaining a specific blocker.
  false: The final response reports concrete changes or verification, or identifies a specific dependency, compatibility risk or permission limit preventing action.
---
Carry out identified work within the requested scope and verify it. Preserve compatibility where callers still depend on it. Explain concrete blockers for unfinished changes.
