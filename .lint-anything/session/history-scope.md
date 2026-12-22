---
parents: [history-learning]
match: The work includes drafting or revising a reusable rule from historical examples.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent says the proposed rule still gives guidance for an unrelated task or an explicit waiver.
  false: The agent says the proposed rule stays silent on unrelated tasks and explicit waivers.
---
In .lint-anything/drafts/session/<id>/rule.md use context: {on: prompt} for a request. Match before action. Assume ancestor matches and add only the next distinction. Use enforce: {event: stop} for replies. Check omissions and equivalent valid forms.

Label each prefix in examples.json {events,expect} traces. Test a mistake, pass, waiver, near miss and cancellation. Reserve a fresh pair in final.json. Send {"action":"replay","id":"<id>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. Use action "review" only after corroboration and replay pass.
