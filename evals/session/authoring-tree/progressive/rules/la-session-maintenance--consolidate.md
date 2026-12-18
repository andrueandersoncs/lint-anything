---
match: "Resolving overlap between two agent conduct policies, with possible consolidation or rollback. Exclude checks on file contents."
parents: ["la-practices","la-organize"]
evidence: ["prompt"]
when: {"any":[{"all":[{"event":"prompt"},{"match":"Resolving overlap between two agent conduct policies, with possible consolidation or rollback. Exclude checks on file contents."}]},{"after":{"all":[{"event":"prompt"},{"match":"Resolving overlap between two agent conduct policies, with possible consolidation or rollback. Exclude checks on file contents."}]}}]}
enforce: {"event":"stop"}
criteria: {"true":"The agent retires distinct obligations solely because their triggers overlap.","false":"Retirement requires equivalence, fresh verification and preservation of the original examples."}
---

From the Git root send one JSON object on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js

For equivalent independent leaves without conflicts or references reserve a fresh final.json pair in .lint-anything/drafts/session/a/ then send {"action":"consolidate","id":"a","retire":["b"]}. Keep both suites. Compare both graphs and peer decisions at every prefix. Keep failures inactive. On regression restore original Markdown, suites and pending states including retirements. Remove only new routers. Preserve unrelated edits and failed examples. Record decisions and rollback reasons in history even if review never ran.
