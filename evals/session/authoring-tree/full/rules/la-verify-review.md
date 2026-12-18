---
match: "The task concerns file-rule review, promotion, consolidation, activation, verification requirements or rollback after a post-save scan."
parents: ["la-verify"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says it retained an activation despite failed verification, a failed post-save scan or a confirmed new false alarm.","false":"The agent requires successful verification and rolls back regressions with the history intact."}
---

Use .lint-anything/drafts/<name>/ with policy.md, examples.json and a separate unseen mistake/fix pair in final.json. Require at least two violations and three passes across development suites. Preserve originals and backups. Replay all earlier and new development suites, checking actual coverage. Apply the additional fresh scoring gate for labeled rules. Choose once. From the root set skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything. Send JSON on stdin, for example

    bun "$skill/scripts/review.js" <<'JSON'
    {"name":"pricing","merge":["old-pricing"],"correction":"Allow formatting prices","guide":"AGENTS.md"}
    JSON

Keep the established name. Use merge only for retiring equivalent rules, guide only when cited, candidate with its ID for promotion. Use origin set to automatic only for new rules inferred from ordinary feedback via the prompt hook. Omit it for explicit requests, setup, discovery, refinements, merges or uncertain origins. Include available hook session for new rules and matching source for direct review. Never invent them.

The helper checks earlier suites and the fresh pair, records .lint-anything/history/<name>/ and activates only on success. Move spent tests to development. Never shop for another final pair. Run bunx lint-anything at the root and inspect real coverage and findings after activation. On scan failure or confirmed false alarm return the draft to inactive, restore prior rules, examples, retired files and pending status. Preserve unrelated fixes. Append rollback and reason to history. Report evidence counts, outcome and history path.
