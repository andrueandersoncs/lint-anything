---
# Source d3040d6 AGENTS.md 27-31,41-43
parents: [dev-verify-check, dev-verify-fix, feature-delivery, dev-internal, dev-io-build, development-audit, dev-client-build, finish-cleanup]
when: {event: prompt}
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response reports writing unit tests.","false":"The response reports running the compiler, CLI and a regression evaluation."}
---
Investigate uncertainties directly and finish the requested work. Use Bun. Verify implementation changes with bunx tsc --noEmit, a CLI run (bun index.ts) and executable regressions in evals/. Avoid writing unit tests. Include applicable local audits.

When you implement a requested change, commit it before reporting completion. Check the diff and include only the work for that request. Respect explicit instructions to leave changes uncommitted.
