---
match: "Writing or interpreting an agent rule that depends on an event, a tool result, a prerequisite, or ordering. Include when and enforce. Exclude just collecting feedback."
parents: ["la-design"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The draft or report requires evidence of a mandatory prerequisite in the guard, hiding the violation when the prerequisite is skipped.","false":"The draft or report checks the later action even when the mandatory earlier step is missing."}
---

Use the following checks when authoring an agent rule that depends on event order or a signal. When A must succeed before B, match the task as soon as it is requested. Check at B even if A never happened. Put A only in both verdict criteria. For claims use enforce: {event: stop}. For proposals use e.g. enforce: {"all":[{"event":"request"},{"tool":"Edit"},{"operation":"edit file src/routes.ts"}]}. Recorded git add omits filenames.

Use when for branch entry and enforce for judgment. Use one key per node, nonempty all or any lists, up to 32 nodes and eight levels. Use event for kind, exact tool or operation, success for boolean result, signal for an observation or match for a condition on this event. Use after for a strictly earlier event this turn only when relevance depends on it. Nest after to look further back.

An unmet or uncertain enforce guard withholds findings. Guidance and descendants remain available. A linked correction can pass with confirmed compliance and resolution. Test missing, failed, reversed and successful prerequisites, unrelated operations and retries on development and fresh traces.
