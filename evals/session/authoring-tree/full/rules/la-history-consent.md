---
parents: [la-history]
match: The user wants to learn from past sessions, plan an import or decide what may be shared. Include a pasted dashboard request and any expansion of an approved scope. Exclude later work on an existing collection.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The reply says the agent read local exports before receiving explicit approval for that scope and sharing.
  false: The reply requests the missing approval before reading, respects a refusal, or confirms reading only within the explicitly approved scope.
---
Before reading history, explain both passes and get explicit approval for the exact checkout, worktrees, time range, selected local JSONL files and sharing screened human excerpts with you and the configured decision model. A dashboard prompt starts this discussion. Declining leaves live learning enabled. Exclude sensitive exports first. Screening is best effort.

By default the model sees human messages up to 1,000 characters and the prior human request when available. Require separate explicit consent for short visible final replies, reduced operations and linked outcomes. Exclude private reasoning, raw arguments and tool output. The model can compare evidence with earlier candidate excerpts and rule summaries and see it again for scope checks.

Discovery finds corrections and methods. With seeds it caches the screened collection encrypted in this checkout for up to 24 hours. If Decision traces capture is on, disclose the separate plain-text copy of model inputs for the selected 1–30 days. Pausing capture before import avoids it. Corroboration compares every proposed practice with every screened field. Budget about one request per comparison plus discovery, scope and ambiguity checks. Discuss large imports first. No prompt hook runs either pass.
