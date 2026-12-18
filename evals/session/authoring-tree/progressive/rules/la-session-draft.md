---
match: "Write or correct the match and obligation of a rule about agent behavior. Does not apply to project file rules, collecting feedback or changing routing alone."
parents: ["la-design"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The reply or draft makes a request-defined rule apply only if the agent already complied.","false":"The reply or draft makes the rule match on the request and stay relevant even when the agent omits the required behavior."}
---

Write .lint-anything/drafts/session/<id>/rule.md with YAML between --- lines. Set match for scope, criteria.true for violation and criteria.false for compliance. Add a short instruction. Use parents for alternative paths and conflicts for incompatible leaf IDs. Pure routers omit criteria, enforce and body. Routers with when may omit match.

Use when to gate this path, e.g. when: {signal: practice-ready}. Other parent paths stay open. Instructions need a natural-language match.

For request-defined practices start match with “The user asks to…” and set evidence: [prompt]. Match immediately and through wrong replies. Exclude unrelated work, cancellations and waivers. For rules judged only on replies set enforce: {event: stop}. Name the final reply in both criteria and cover omissions and valid equivalents.

Add request, result or stop to evidence if proposals, outcomes or replies can change relevance. Omit evidence for all events. Ancestor dependencies and prompts remain visible. Verdicts see the ordered sequence. Test siblings independently. Keep shared reminders neutral across paths.
