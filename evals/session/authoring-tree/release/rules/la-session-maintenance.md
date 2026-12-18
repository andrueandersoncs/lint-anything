---
match: "Restructuring session conditions, including moving an existing rule under a new branch while keeping independent parents, or reviewing a session rule overlap notice."
parents: ["la-practices","la-organize"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent reports retiring a distinct obligation solely because two rules share a trigger.","false":"The report preserves distinct obligations or limits retirement to verified equivalents with matching scope and timing."}
---

For a structural change to the session graph, preserve each obligation and all independent parent paths. After activation or a startup suggestion, compare triggers, obligations, timing, exceptions and evidence. Startup can flag identical conditions or sample up to 32 summaries. Overlap grants no permission to retire. Save examples for every affected descendant including a mistake, pass and unrelated case.

From the Git root send one JSON object on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js

For root leaves with identical match, when and evidence use {"action":"refactor","id":"new-parent","children":["a","b"]}. The parent inherits those dependencies.

For nested paths use {"action":"restructure","id":"shared","routes":[{"id":"shared","match":"","when":{"signal":"practice-ready"},"parents":[]},{"id":"a","match":"The practice needs verification.","parents":["shared","other"]}],"remove":["obsolete"]}. Include only changes. Supply complete parent lists, retaining all valid alternatives. New nodes only route. Use match "" for a router with only when. Preserve dependencies and agent-initiated triggers. Omitted evidence on new nodes includes all events. Reassign children before removing obsolete routers.

For equivalent independent leaves without conflicts or references reserve a fresh final.json pair in .lint-anything/drafts/session/a/ then send {"action":"consolidate","id":"a","retire":["b"]}. Keep both suites. Compare both graphs and peer decisions at every prefix. Keep failures inactive. On regression restore original Markdown, suites and pending states including retirements. Remove only new routers. Preserve unrelated edits and failed examples. Record decisions and rollback reasons in history even if review never ran.
