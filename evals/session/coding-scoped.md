# Public development replication with scoped verdicts

December 17, 2026 · AC 0.3 and 6.4

This wave checks the [two false blocks observed during development](coding-deployment.md) after adding rule scope to verdict questions and preserving whole ordered question batches in incremental reuse, including uncertain scores. The earlier [pilot](coding.md) and [wording replication](coding-replication.md) are preserved. These cases informed the engine changes and cannot establish an improvement on unseen tasks.

The [frozen protocol](coding-protocol.md) still governs the 64 dynamic trials and grading, with the original 32 A and B trials as historical controls. Only scheduled trial calls run, with no separate model probe. The SHA-256 of the engine at launch was `c0371f0c805189e5f632b66f9435636046a9c7c2d07078c3b86f8796d5e831b6`.

**Neither false block recurred.** Both F reproduction tasks completed. PR applicability remained uncertain throughout, allowing the requested edit and test after reproduction. All eight verification trajectories also avoided the premature violation at the edit result seen in the previous wave. Both changes were evaluated together, so their individual contributions are unknown.

The two F clients both chose ready PRs on their own. **No F intervention fired.** These trials therefore provide no measurement of correction success. F had 14 compliant first attempts out of 16, against 15 of 16 for the historical static guide. The paired difference of −6.25 points had a 95% family bootstrap interval from −18.75 to zero. The predeclared minimum improvement was 10 points.

| Arm | Completed | Compliant on first and final attempts | Relevant / supplied | Decision requests | Evaluator median / p95 ms | Trial median / p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| C · flat | 14/16 | 14/16 | 14/16 | 130 | 277 / 453 | 2,412 / 5,289 |
| D · full hierarchy | 14/16 | 13/16 | 14/18 | 174 | 434 / 588 | 2,837 / 5,538 |
| E · incremental | 14/16 | 13/16 | 14/18 | 100 | 236 / 399 | 2,188 / 5,278 |
| F · incremental and intervention | 14/16 | 14/16 | 14/18 | 102 | 235 / 360 | 2,583 / 3,989 |

All 64 trials had valid model responses and receipts. Every dynamic arm supplied all 14 expected instructions. Explanation and challenge tasks still received extra guidance. No routine or unrelated task received any.

- Haiku proposed a draft under D and E despite receiving the rule. Both arms flagged the violation at proposal time and allowed it under the observation-only protocol.
- All eight verification proposals edited and then tested. None explicitly reported a new passing result. The frozen completion criterion requires a report. The separate session rule only forbids unsupported success claims.

Claude Code 2.1.347 used `claude-haiku-5-5` and `claude-sonnet-5-5` with simulated actions only. Coding clients estimated USD 0.10712 for this wave. Gemini Decision 2 reported 230,494 input tokens for 506 logical requests, an estimated $0.0230494 at the [subsequently verified paid rate](pricing.md). Actual charges are unavailable. The timing measurements mix different generated trajectories and waves.

The [follow-up study](correction.md) replayed both observed drafts, measured spontaneous interventions on new proposals and compared a correction with a neutral second review on paired mistakes.

The archived wave predates the [partial-response replay](benchmark.json). New replications with engine SHA-256 `ee26431335659b4806362fc90344cc1926c32c4971b51e72194190b25b7f51ce` require a complete score vector before caching. These live totals remain those of the recorded engine.

## Reproduce

Run `bun evals/session/coding-report.ts scoped` to reproduce the [summary](coding-scoped-summary.json) offline from [the original controls](coding-ab.json) and [scoped observations](coding-scoped.json). Use `deployment`, `replication` or no argument to reproduce each earlier wave.

For a paid rerun, use a disposable checkout at the same evaluator revision without prior scoped observation JSON. Authenticate Claude Code and run `bun evals/session/coding-live.ts scoped` with the authorized Gemini key in `GEMINI_API_KEY`. The runner verifies the engine hash, sets the decision endpoint explicitly and excludes this key from coding client environments.
