# Development work and cleanup

Run `bun --no-env-file evals/session/regression/work.ts` for the open list. Resume at the first open item. Add follow-ups and cleanup here as soon as they surface.

The [local suite](evals/session/regression/local.ts) prints this list and fails on unchecked tasks, missing records or missing verification. Run `bun --no-env-file evals/session/regression/local.ts` for the installed regressions and `bun --no-env-file evals/session/regression/dogfood.ts` for the live checkout audit.

## Findings from the [prepublication review](evals/session/regression/audit-2a62957/README.md)

- [x] Tool verdicts — [Replay matched and unrelated operations](evals/session/regression/scopes.ts) and keep multi-tool claims inconclusive when evidence is missing.
- [x] Holdout evidence — [Reject uncertain matches and verdicts](evals/session/regression/delivery.ts) alongside the positive and reversal cases.
- [x] Reviewer outcomes — [Check collaboration signals and independent reply enforcement](evals/session/regression/delivery.ts) without crediting an unverified review.

[Follow-up results and limits](evals/session/regression/README.md#prepublication-follow-up)

**Desktop coverage limit.** Codex can report an operation long after its completion record falls outside the 128 KiB transcript window. One delayed shell result in this review arrived after roughly 2.5 MB of intervening records. The hook correctly withheld success. The [installed regression](evals/session/regression/delivery.ts) checks that this cannot earn a pass and that the independent reply rule stays active. Recovering the delayed command status itself remains a limit on desktop coverage.

## Incremental matching

[Results and limits](evals/session/regression/README.md#localized-invalidation-and-continuity)

- [x] Localized invalidation — [65 prompt-only scores](evals/session/trace-intents.ts) survive an unknown tool outcome without a new request.
- [x] Enforcement continuity — [recorded Gemini decisions](evals/session/regression/delivery-gemini.ts) preserve the independent intervention and correction. Unknown outcomes cannot earn a pass.
- [x] Cross-turn reuse — [installed hooks](evals/session/regression/delivery.ts) reuse identical current-turn inputs and invalidate changes to intent, model, ancestry or cancellation.
- [x] Autonomous optimization — [dashboard replay](evals/session/regression/delivery.ts) verifies a proposed scope on a separate conversation and rejects a counterexample without changing active rules.
- [x] Cleanup — retired the blanket invalidation gates, updated replay and documentation, and [checked the installed hooks and dashboard](evals/session/regression/dogfood.ts) for drift.
