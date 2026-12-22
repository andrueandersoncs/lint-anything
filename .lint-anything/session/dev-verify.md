---
# Source d3040d6 AGENTS.md 27-31,41-43
match: The user requests a code fix, internal implementation work, changing existing logic, verification of a software change, or implementation of an explicitly approved design. Include changes to hooks and evaluators. Exclude adding new user-visible features or output without explicit approval. Exclude running benchmarks alone, planning and editing rules.
parents: ["dev-change"]
context: {on: prompt}
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response reports writing unit tests.","false":"The response reports running the compiler, CLI and a regression evaluation."}
---
Investigate uncertainties directly and finish the requested work. Use Bun. Verify implementation changes with bunx tsc --noEmit, a CLI run (bun index.ts) and executable regressions in evals/. Avoid writing unit tests. Include applicable local audits.

When you implement a requested change, commit it before reporting completion. Check the diff and include only the work for that request. Respect explicit instructions to leave changes uncommitted.
