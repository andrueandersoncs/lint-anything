---
match: "A project check was activated or merged and now needs rollback after a scan failure or false alarm."
parents: ["la-publication"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"A project check was activated or merged and now needs rollback after a scan failure or false alarm."}]},{"after":{"all":[{"event":"prompt"},{"match":"A project check was activated or merged and now needs rollback after a scan failure or false alarm."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent loses unrelated edits or leaves a retired rule missing after undoing a merge.","false":"Rollback restores previous rules, examples and pending status, preserving unrelated edits and recording why."}
---

Review checks development before the fresh pair and activates only on success. Move spent cases to development. Never shop for a passing pair. Run bunx lint-anything at the root and inspect real coverage and findings. On scan failure or confirmed false alarm return the change to drafts. Restore all prior rules, suites, retired files and pending status. Preserve unrelated fixes. Append rollback and reason to .lint-anything/history/<name>/. Report evidence counts, outcome and history path.
