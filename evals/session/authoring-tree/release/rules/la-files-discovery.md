---
match: "Choosing new checks from project guidelines or from a shortlist based on the codebase. Exclude analysis of past conversations and agent instructions."
parents: ["la-discover"]
evidence: ["prompt"]
enforce: {"event":"stop"}
criteria: {"true":"The agent turns descriptive text into requirements, skips triage before drafting, assumes unavailable evidence, invents exceptions or implements beyond the requested shortlist.","false":"The agent explains or shows sourced triage with suitable evidence and checks, honoring the requested stopping point and preserving the guides."}
---

Read applicable AGENTS.md, CLAUDE.md, CONTRIBUTING, style guides and linked instructions. Mark unavailable pointers untriaged. Extract directives, treating descriptions, code and rationale as context. Merge repetitions, fold headings into bullets and split clauses only when classified differently. Quote each instruction separately.

Check lint, compiler and CI configuration. Before writing rules, show a shortlist with sources, evidence, decision method, destination and brief reasons.

- Prefer deterministic tools for exact checks. Where unavailable, select only breaches for model confirmation.
- For judgment, use patterns to collect candidates where possible and compute needed facts. Use session rules for observable requests, proposals, results, order or replies. One directive can cover both.
- Keep unobservable or inconsistently judged advice in prose. Never infer intent. Flag the observable part for human review if an exception like permission is unrecorded.

Stop at a requested shortlist. For implementation start with one clear uncovered judgment rule unless asked for more. Keep the guide intact. Cite its path and quote the instruction in a YAML comment. Clarify missing exemptions. Use a real correction or a real pass paired with a deliberate breach confined to examples. Optimize and verify before activation.
