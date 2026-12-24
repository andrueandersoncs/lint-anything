---
status: conflicted
sessions:
  - bbd9cb85f27d593a
lastSupported: 2026-12-24
expires: 2027-01-23
---
# Keep a reply paired with its question or selected passage when preparing the current prompt for scenario matching.

Inactive · 1 supporting session. Scope unresolved until verified.

- 2026-12-24 · Support · bbd9cb85f27d593a · session/scenario.ts:48 preserves the linked content while omitting host metadata. See evidence/bbd9cb85f27d593a-scenario.json — Flattening the reply made requests about different proposals identical. (Current prompt experiments with an explicit link in the submitted event)
- 2026-12-24 · Conflict · bbd9cb85f27d593a · session/context.ts:114. See evidence/bbd9cb85f27d593a-context.json — Use the established parent path for a reply. Keep quoted text out of branch selection and match only the current human event. Comparing the selection with the entire earlier reply suppressed an established path. The same child now sees identical requests for plain, selected and wrapped replies. (Incremental matching after an observed assistant question)
