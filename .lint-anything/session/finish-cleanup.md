---
parents: [finish-obsolete, finish-deferred, finish-replacement, finish-backlog]
when: {event: prompt}
context: {on: prompt}
checkEvidence: [stop]
enforce: {event: stop}
criteria:
  true: The reply reports keeping an obsolete implementation or postponing cleanup.
  false: The reply reports completing the requested cleanup or a specific blocker.
---
When replacing code, migrate callers and remove all superseded implementations and compatibility wrappers. Update setup, documentation, examples and regression checks. Verify that no stale references remain.
