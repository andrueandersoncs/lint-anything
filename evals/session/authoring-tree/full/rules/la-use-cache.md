---
match: "The request concerns cache invalidation, rerun behavior, CI persistence, usage, pricing or reducing model cost for lint-anything."
parents: ["la-use"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says to clear all cache data to refresh verdicts while retaining local fix counts, or interprets unavailable pricing as free.","false":"The agent limits a requested refresh to the stopped linter's answer database and sidecars and distinguishes unavailable pricing."}
---

Keys include model and endpoint, rule body and criteria, item text and media contents. Answers expire after 30 days. Unchanged items hit the cache. Editing a rule's body or criteria re-asks all its items. Edited text or media re-asks affected items. Preserve .lint-anything/cache between CI runs when appropriate and ignore it in Git. To force fresh answers without losing dashboard fix counts, stop the linter and remove only .lint-anything/cache/answers.sqlite and its -wal and -shm sidecars if authorized. Deleting the directory loses local counts.

From the root bunx lint-anything --debug adds per-rule usage on stderr. CLI pricing covers Clef ($0.24 per million input tokens with free output). A dash for other models means unknown. Check provider charges separately. Inspect and count selector output before sending, as spend is uncapped.
