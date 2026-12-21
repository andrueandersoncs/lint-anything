---
parents: [project-practices]
match: The user specifies an ongoing way for coding agents to work or asks for agent procedures to be enforced by rules instead of documentation. Include directions in annotations. Exclude code style or implementation constraints on files, authoring a specific rule, mining past sessions and one-off actions.
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply explicitly says only static written guidance was added and rule enforcement was deferred.
  false: The agent reports verifying or activating a session rule, confirms coverage by existing rules, or gives a concrete reason verification failed.
---
Use lint-anything itself for recurring development practices. Find existing branches, express the situations and observable checks as ordinary rules, and verify positive, exception and silence cases before activation. Keep user-facing product guidance separate.
