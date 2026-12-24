---
parents: [project-practices, recurring-reports]
match: The requirement concerns agent behavior.
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply explicitly says only static written guidance was added and rule enforcement was deferred.
  false: The agent reports that a session rule was tested, activated, already covered or failed verification.
---
Use lint-anything itself for recurring development practices once learning requirements are met. Find existing branches, express the situations and observable checks as ordinary rules, and verify positive, exception and silence cases before activation. Keep user-facing product guidance separate.
