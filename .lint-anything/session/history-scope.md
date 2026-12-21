---
parents: [history-learning]
match: The work includes drafting or revising a reusable rule from historical examples.
context: {on: prompt}
enforce: {event: stop}
criteria:
  true: The agent says the proposed rule still gives guidance for an unrelated task or an explicit waiver.
  false: The agent says the proposed rule stays silent on unrelated tasks and explicit waivers.
---
Use context: {on: prompt} for a practice triggered by a request. Match it before the agent acts and keep checking it if the reply is wrong. Let a child ask only what its parents leave undecided. For reply rules use enforce: {event: stop}. Check omissions and equivalent valid forms. Test a near miss, waiver and cancellation.
