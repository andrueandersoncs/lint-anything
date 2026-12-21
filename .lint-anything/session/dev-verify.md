---
# Source d3040d6 AGENTS.md 27-31,41-43
match: "The task involves implementing or verifying a change to lint-anything software, including choosing verification commands before editing. Exclude a design outline with no request to implement or verify, authoring a rule or fixing code it flags."
parents: ["dev-change"]
evidence: ["prompt"]
matchWindow: "turn"
checkEvidence: ["stop"]
enforce: {"event":"stop"}
criteria: {"true":"The response reports writing unit tests.","false":"The response reports running the compiler, CLI and a regression evaluation."}
---
Investigate uncertainties directly and finish the requested work. Use Bun. Verify implementation changes with bunx tsc --noEmit, a CLI run (bun index.ts) and executable regressions in evals/. Avoid writing unit tests. Include applicable local audits.
