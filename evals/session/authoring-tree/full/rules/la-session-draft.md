---
parents: [la-session]
match: The user wants to draft or revise the applicability, evidence or verdict of an agent rule, including from corroborated historical practices. Include a rule that loses relevance after the wrong answer.
evidence: [prompt]
enforce: {event: stop}
criteria:
  true: The reply or draft makes a request-defined rule apply only if the agent already complied.
  false: The reply or draft makes the rule match on the request and stay relevant even when the agent omits the required behavior.
---
Write .lint-anything/drafts/session/<id>/rule.md with YAML between --- lines. Use match for the situation, criteria with true for an observable violation and false for compliance, then a short plain-text instruction after the header. Pure routers omit criteria, enforce and body. Use parents for alternative paths. Use conflicts for incompatible leaf IDs.

For a request-defined practice start match with “The user asks to…” and set evidence: [prompt]. Match immediately and through incorrect replies. Exclude unrelated tasks, cancellations and explicit waivers. For reply checks use enforce: {event: stop} alone. Name the final reply in both criteria, covering omissions and valid equivalents.

Include request, result or stop in evidence only if a proposal, outcome or visible reply can change relevance. Omit evidence for all events when uncertain. Ancestor dependencies and human prompts remain visible. Verdicts see the ordered sequence. Check an unrelated read, changes of task, partial waivers and resumption. Test siblings independently. Keep shared reminders neutral across paths.
