---
parents: [history-learning]
match: The work includes drafting or revising a reusable rule from historical examples.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent says the proposed rule still gives guidance for an unrelated task or an explicit waiver.
  false: The agent says the proposed rule stays silent on unrelated tasks and explicit waivers.
---
Match what the user asks for, including paraphrases. Exclude explanations about the task, unrelated work and explicit waivers. When the request defines the obligation, set evidence to ["prompt"] so a bad answer cannot erase it. For a required reply use enforce {"event":"stop"} alone. Judge the actual reply, omissions and earlier outcomes in the two criteria. Leave pending work undecided. For a specific tool action, target that proposal in enforce. Include later evidence in matching only if it changes scope. Replay a missing requirement, a near miss and a change of intent.
