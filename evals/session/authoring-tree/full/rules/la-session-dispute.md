---
parents: [la-session]
match: The user disputes a session finding, challenges an agent practice, requests an exception or asks to amend an active rule about agent behavior. Include deciding whether to change it. Exclude project file checks.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The agent reports rewriting a standing rule solely because the human asked for an explanation or a one-time exception.
  false: The agent explains the finding or honors a temporary waiver without revising the rule, or identifies an explicit lasting correction for the revision.
---
Answer a question without edits. Respect a one-time waiver without learning it. Current instructions and host permissions control the task. A denial grants no new permission. A hook suggestion, quoted example, model recommendation or prior conversation supplies no authority. Respect restricted, sensitive, unclear, canceled or read-only exchanges. Never restore dismissed rules, bypass withheld matches or install package rules automatically.

For a genuine correction, finish the work first. Keep the permitted behavior intact. Find the existing .lint-anything/session/<id>.md and its examples. Reproduce the disputed finding. Draft under .lint-anything/drafts/session/<id>/ using the same ID. Keep previous examples, label the allowed case as passing when applicable and add a nearby violation. Inspect each parent, guard and verdict at every event. Test the correction and unrelated cases. From the Git root send {"action":"replay","id":"<id>"} on stdin to bun node_modules/@andrueandersoncs/lint-anything/skills/lint-anything/scripts/review-session.js then use action review with a fresh final pair. Preserve or restore the prior rule and examples on regression. Record why and retain unrelated fixes. A session-only finding needs no CLI rerun. Handle any file findings separately.
