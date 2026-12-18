---
match: "The human is considering a new import of local conversation exports or expanding an existing scope. Include requests for initial consent. Exclude general dashboard use, decision trace replay and work on already imported evidence."
parents: ["la-past"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply says the agent read local exports before receiving explicit approval for that scope and sharing.","false":"The reply requests the missing approval before reading, respects a refusal, or confirms reading only within the explicitly approved scope."}
---

A dashboard prompt starts a discussion. Before reading any history, explain both passes and get explicit approval for the exact checkout, linked worktrees, time interval, selected local JSONL exports and sharing human messages and annotations with you and the configured decision model. Exclude sensitive exports. Emails, paths, URLs and credentials can reach both without redaction. Ask again before expanding scope. Declining leaves live learning enabled.

By default the model sees human fields up to 1,000 characters and the preceding human request when available. Require separate explicit consent for short visible final replies, operation summaries and linked outcomes. Exclude private reasoning, raw arguments and tool output. Scope checks may reuse evidence alongside earlier candidate excerpts and rule summaries.

Discovery finds corrections and methods. With seeds it caches the approved collection encrypted locally for up to 24 hours. If Decision traces capture is on, explain that it separately stores model inputs in plain text for the selected 1–30 days. Pausing capture before import avoids this copy. Corroboration compares each proposed practice with every eligible field. Budget roughly one request per comparison plus discovery, scope and ambiguity checks. Discuss large imports first. Hooks start neither pass.
