---
parents: [la-files]
match: >
  The user asks to learn this codebase, extract or prioritize lint checks from project instructions, classify which guidance is enforceable, or explain how to do so. Include shortlist-only requests.
evidence: [prompt]
enforce: {event: stop}
criteria:
  "true": The agent turns descriptive text into requirements, skips triage before drafting, assumes unavailable evidence, invents exceptions or implements beyond the requested shortlist.
  "false": The agent explains or shows sourced triage with suitable evidence and checks, honoring the requested stopping point and preserving the guides.
---
Read applicable AGENTS.md, CLAUDE.md, CONTRIBUTING, style guides and links. Mark unreadable pointers untriaged. Extract directives, using descriptions, code and rationale as context. Merge repetitions, fold headings into bullets and split clauses only if classified differently. Quote each separately.

Before writing, show the shortlist with each instruction, source, observable evidence, decision method, destination and a brief reason. Check lint, compiler and CI configuration first.

- Prefer deterministic tooling when exact. If unavailable, select only breaches for model confirmation.
- For judgment, select candidates by pattern where possible and compute needed facts. For observable requests, actions, order, results or replies use session rules. Some directives cover both.
- Leave unobservable or inconsistently labelable advice in prose. Never infer intent. Flag an observable part for human review if an exception like permission is unrecorded.

Stop if shortlist only. For implementation start with one clear uncovered judgment rule unless asked for more. Keep the guide intact. Cite its path and exact line in a YAML comment. Clarify missing exemptions before generalizing. Use a real correction or a real pass paired with a deliberate breach confined to examples. Optimize and verify before activation.
