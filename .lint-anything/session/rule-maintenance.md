---
parents: [rule-authoring]
match: The user requests restructuring or consolidating overlapping lint-anything rules, including completing or rolling back an attempted merge.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent says it retired a distinct obligation solely because two rules shared a topic or trigger.
  false: The report says the distinct obligations stayed separate.
---
Compare triggers, instructions, exceptions and evidence. Share common conditions. Let each child add only the distinction still needed on its path. Merge only equivalent obligations with equivalent scope. Retain the established ID, every valid path and all examples. Compare original and draft at every event or location. Add an unrelated case and a mistake/pass pair per obligation. An empty selection cannot prove a pass.

From the Git root send JSON on stdin. For contextual branches use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js with action "restructure", id and routes. Each changed route needs id, local match and complete parents. For new routers include context. Reassign children before listing obsolete routing IDs in remove. For identical noncontextual root conditions use action "refactor" with a new id and children. For duplicate independent leaves use action "consolidate" with retained id and retire list, with a fresh pair in .lint-anything/drafts/session/<id>/final.json.

For files use bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review.js with name, correction and merge listing other names to retire. Verify all suites and a fresh pair. Check the real project after activation. Keep failures inactive. On regression restore original rules, suites and pending states including retirements. Preserve unrelated fixes. Record verdicts, retained rules and rollback reasons in Markdown history even if review never ran.
