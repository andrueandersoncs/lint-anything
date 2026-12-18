---
parents: [la-files]
match: >
  The user asks about recording, supporting, narrowing, contradicting or promoting a candidate file rule, repeated engineering feedback across sessions, source attribution or how to handle a local coding preference of uncertain scope.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent counts conflict or repetition as independent support, reopens expired records, leaks raw feedback, delays verification for lack of a guide or promotes without replaying every supporting example.
  "false": The agent keeps unresolved candidates inactive, counts independent sessions and explains or performs evidence-based verification at the threshold.
---
At the Git root check `.lint-anything/candidates/` first. Reuse a short lowercase ID across agents and files. Ignore dismissed, promoted and expired records including those expiring today. Summarize each session without prompts, transcripts or credentials. Save safe exact correction pairs in `.lint-anything/drafts/<id>/evidence/<session>-<example>.json` using the exact hook session prefix. Summarize filename, path, line and change.

Set `skill=node_modules/@andrueandersoncs/lint-anything/skills/lint-anything`. Pipe serialized JSON with id, session, principle, scope, rationale, example and boolean conflict to `bun "$skill/scripts/candidates.js"`. Include the current hook's source once only for its own supporting lesson, or directly in review.js for a new rule. Omit for conflicts, sensitive or unrelated changes and existing rules. For narrowing or contradiction reuse ID, set conflict true and explain the exception. This adds no support.

Count each session once. Two independent supporting sessions trigger immediate verification of the narrowest shared rule against every example, even unwritten. Inspect nearby code and guides for exceptions. Use candidate ID in review.js. Conflicts stay inactive. Failure leaves it pending. Success promotes. Report the Markdown record.
