---
match: "The user explicitly requests costs, measured usage or clearing or bypassing cached results."
parents: ["la-command"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent says to clear all cache data to refresh verdicts while retaining local fix counts, or interprets unavailable pricing as free.","false":"The agent limits a requested refresh to the stopped linter's answer database and sidecars and distinguishes unavailable pricing."}
---

Answers are cached for 30 days by model, configured endpoint, rule body, criteria, item text and media contents. A body or criteria edit asks again for every item of that rule, including whitespace edits to the body. Changed text or media repeats only affected questions. Preserve .lint-anything/cache between CI runs when appropriate and ignore it in Git.

To refresh verdicts without losing dashboard fix counts, stop the linter and, if authorized, remove only .lint-anything/cache/answers.sqlite and its -wal and -shm sidecars. Deleting the directory loses local counts.

Inspect selectors and count items before sending. Spending is uncapped. From the root bunx lint-anything --debug adds per-rule usage on stderr. CLI pricing covers Clef on Workers AI ($0.24 per million input tokens, free output). A dash means unknown pricing. Check provider charges separately.
