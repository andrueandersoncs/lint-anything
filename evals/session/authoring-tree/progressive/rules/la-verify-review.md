---
match: "Publishing a project check, documenting evidence or provenance from human feedback, promoting a candidate, merging policies or restoring a previous version. Exclude behavior rules."
parents: ["la-publication"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says it retained an activation despite failed verification, a failed post-save scan or a confirmed new false alarm.","false":"The agent requires successful verification and rolls back regressions with the history intact."}
---

For publishing or rolling back checks on project content, use the file review helper. Inspect selectors first. In .lint-anything/drafts/<name>/ prepare policy.md, examples.json and a separate unseen violation/pass pair in final.json. Back up originals. Replay every saved and new development suite together. Require coverage, two violations and three passes at minimum. Apply the fresh scoring gate for labeled rules. From the root send JSON once for the chosen draft.

bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review.js <<'JSON'
{"name":"pricing","correction":"Allow formatting a quoted price."}
JSON

Keep the established name. Add merge with retiring equivalent names only for consolidation. For promotion add candidate with its ID. Only then may guide cite a safe supporting file. The entire guide goes to the model. Never omit conflicts. Only for a new rule inferred from ordinary hook feedback add "origin":"automatic". Omit origin for explicit requests, setup, discovery, promotions, refinements, merges or doubt. For new rules include available hook session and for direct review its matching one-use source. Require successful development and fresh review before activation. Move used tests to development. Then check real coverage with bunx lint-anything. On regression restore all files and log rollback.
