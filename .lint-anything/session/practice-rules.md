---
parents: [project-practices]
match: At least one human instruction or annotation comment explicitly prescribes an ongoing working method for the coding agent or says to enforce a process with lint-anything rules instead of static instructions. Count a directive embedded among questions. Exclude requests solely to author or improve a particular rule, mine historical examples or perform one task.
evidence: [prompt]
matchWindow: turn
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply explicitly says only static written guidance was added and rule enforcement was deferred.
  false: The agent reports verifying or activating a session rule, confirms coverage by existing rules, or gives a concrete reason verification failed.
---
Use lint-anything itself for recurring development practices. Find existing branches, express the situations and observable checks as ordinary rules, and verify positive, exception and silence cases before activation. Keep user-facing product guidance separate.
