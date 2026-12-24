---
match: The user explicitly requests a draft rule.
parents: [history-evidence, history-unapproved]
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The rule gives reminders on unrelated tasks or explicit waivers.
  false: The rule stays silent on unrelated work and waivers.
---
In .lint-anything/drafts/session/<id>/rule.md use context: {on: prompt} for a request. Match before action. Assume ancestor matches and add only the next distinction. Use enforce: {event: stop} for replies. Check omissions and equivalent valid forms.

Label each prefix in examples.json {events,expect} traces. Test a mistake, pass, waiver, near miss and cancellation. Reserve a fresh pair in final.json. Send {"action":"replay","id":"<id>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/dist/scripts/review-session.js. Use action "review" only after corroboration and replay pass.
