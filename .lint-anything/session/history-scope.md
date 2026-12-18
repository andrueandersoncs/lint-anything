---
parents: [history-learning]
match: The work includes drafting or revising a reusable rule from historical examples.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says the proposed rule still gives guidance for an unrelated task or an explicit waiver.
  false: The agent says the proposed rule stays silent on unrelated tasks and explicit waivers.
---
Draft a condition about the request itself. Start with "The user asks to…" and exclude unrelated work and explicit waivers. It must match immediately, before the agent acts, and stay relevant on a wrong answer. Use evidence ["prompt"] for a request-defined task. Verdicts still see the full sequence. For reply rules set enforce to {"event":"stop"} alone. Check omissions and equivalent valid forms in criteria. Test a near miss, waiver and cancellation.
