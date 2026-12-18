---
match: "The task requests replaying, testing or writing examples for a project file policy, draft or selector. Include disputed findings and unreached examples."
parents: ["la-verify"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent declares replay successful for an unreached line or a pass case that only received review.","false":"The agent requires actual coverage and the expected verdict for each replay target."}
---

From the project root inspect the rule and selector before executing it. Set skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything and substitute actual paths. Supply all assigned development suites together, once per rule version.

    bun "$skill/scripts/replay.js" draft.md examples.json earlier.json

Use an examples JSON object with relative path and before (violation) and after (pass) objects each with source and 1-based line. Additional cases in cases each have unique name, expect ("pass" or "violation"), path, source and line. Keep final.json unseen. Replay isolates revisions. For each target the selector must emit the corresponding relative path and 1-based inclusive lines covering that line. At least one covering violation confirms a violation. Every covering item must pass to confirm a pass. Review and inconclusive fail a pass. Exit 1 means mismatch. Exit 2 means verification failed, including a target with zero coverage. Check path, boundaries and missing context before changing criteria. Compare on labeled real targets with score.js if isolated replay loses essential context.
