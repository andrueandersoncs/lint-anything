# Development work and cleanup

Run `bun --no-env-file evals/session/regression/work.ts` for the open list. Resume at the first open item. Add follow-ups and cleanup here as soon as they surface.

The [local suite](evals/session/regression/local.ts) prints this list and fails on unchecked tasks, missing records or missing verification. Run `bun --no-env-file evals/session/regression/local.ts` for the installed regressions and `bun --no-env-file evals/session/regression/dogfood.ts` for the live checkout audit.

## Open findings from the [prepublication review](evals/session/regression/audit-2a62957/README.md)

- [ ] Isolate missing tool outcomes by operation when a rule's verified scope allows it. Require the correct pass and violation for confirmed edits after an unrelated unknown read, while keeping dependent claims inconclusive.
- [ ] Reject refinement proposals whose held-out cases provide no conclusive decision about the target. Add the all-unknown counterexample to the installed regression alongside the positive and reversal cases.
- [ ] Check how Codex reports collaboration tool results and verify live enforcement when the host supplies no status. Do not infer success from missing evidence.

## Incremental matching

[Results and limits](evals/session/regression/README.md#localized-invalidation-and-continuity)

- [x] Localized invalidation — [65 prompt-only scores](evals/session/trace-intents.ts) survive an unknown tool outcome without a new request.
- [x] Enforcement continuity — [recorded Gemini decisions](evals/session/regression/delivery-gemini.ts) preserve the independent intervention and correction. Unknown outcomes cannot earn a pass.
- [x] Cross-turn reuse — [installed hooks](evals/session/regression/delivery.ts) reuse identical current-turn inputs and invalidate changes to intent, model, ancestry or cancellation.
- [x] Autonomous optimization — [dashboard replay](evals/session/regression/delivery.ts) verifies a proposed scope on a separate conversation and rejects a counterexample without changing active rules.
- [x] Cleanup — retired the blanket invalidation gates, updated replay and documentation, and [checked the installed hooks and dashboard](evals/session/regression/dogfood.ts) for drift.
