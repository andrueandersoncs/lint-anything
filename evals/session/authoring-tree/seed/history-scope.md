---
parents: [history-learning]
match: The work includes drafting or revising a reusable rule from historical examples.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says the proposed rule still gives guidance for an unrelated task or an explicit waiver.
  false: The agent says the proposed rule stays silent on unrelated tasks and explicit waivers.
---
Match the user's task early enough to guide it. Keep explicit waivers and unrelated requests outside the match. Use the smallest observable scope, independent of sample names. Put the narrower decision point in enforce. Replay a near miss, a waiver and a change of intent.
