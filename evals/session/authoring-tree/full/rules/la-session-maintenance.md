---
parents: [la-session]
match: The user asks to reorganize shared session conditions, split or merge branches, consolidate duplicate practices, review an overlap suggestion or recover from a failed restructuring.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports retiring a distinct obligation solely because two rules share a trigger.
  false: The report preserves distinct obligations or limits retirement to verified equivalents with matching scope and timing.
---
After activation or a startup suggestion, compare triggers, obligations, timing, exceptions and evidence. Startup can flag identical conditions or sample up to 32 summaries. Overlap grants no permission to retire. Save every affected descendant’s examples including a mistake, pass and unrelated case.

From the Git root send one JSON object on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js

For identical root leaves sharing match and evidence use {"action":"refactor","id":"new-parent","children":["a","b"]}. The parent inherits dependencies.

For equivalent wording or nested paths use {"action":"restructure","id":"shared","routes":[{"id":"shared","match":"The user requests a PR.","parents":[],"evidence":["prompt"]},{"id":"a","match":"A base is needed.","parents":["shared"]}]}. Include only changes. Give complete alternative parent lists. New nodes only route. Preserve dependencies and agent-initiated triggers. Omitted evidence includes all events. Reassign children before naming obsolete routers in remove.

For equivalent independent leaves without conflicts or references reserve a fresh final.json pair in .lint-anything/drafts/session/a/ then send {"action":"consolidate","id":"a","retire":["b"]}. Keep both suites. Check both graphs and peer decisions at every prefix. Keep failures inactive. On regression restore original Markdown, suites and pending states including retirements. Remove only new routers. Preserve unrelated edits and failures. Record decisions and rollback reasons in history even if review never ran.
