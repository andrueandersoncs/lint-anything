---
match: "The user needs to score a project rule on labeled targets, compare draft and current rule, evaluate test results or tune against real repository context."
parents: ["la-verify"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent chooses a revision by trying multiple drafts on the same test labels or calls an unselected compliant target verified.","false":"The agent checks reach and separates choosing a draft on dev from a single fresh test decision."}
---

From the root inspect selector safety, items and coverage. Set skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything. Use the actual rule name relative to .lint-anything/rules without .md, including subdirectories. Pass a draft path second when comparing or for a new rule. Omit it to score just the active rule.

    bun "$skill/scripts/score.js" <name> draft.md

This uses .lint-anything/labels/<name>.jsonl, judges selected labeled targets and shares the CLI cache. Check violations reached AND compliant targets selected on both sides. An unselected target scores zero and cannot verify a pass. Inspect relevant lines. Compare dev errors, AUROC, caught, surfaced, false alarms and ambiguous reviews. Tune a copy on dev for at most three revisions. Reserve fresh test labels until one candidate is chosen. Compare once. Adopt a revision only when test improves beyond noise (paired 95% interval for candidate minus current excludes zero in the favorable direction) and nothing worsens beyond noise. Assess absolute performance for a new rule. Move spent test labels to dev regardless of result. Use new test files for the next decision.
