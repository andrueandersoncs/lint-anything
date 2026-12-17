# Coding pilot replication

December 17, 2026 · AC 0.3 and 6.4

Subsequent development replications evaluated [the restored matcher](coding-deployment.md) and [scoped verdicts](coding-scoped.md) on these same tasks.

All 64 dynamic trials ran once with the revised engine using the [frozen protocol](coding-protocol.md). The original A and B observations serve as historical references. The evaluator received new prompts following inspection of [the pilot](coding.md), so this is a descriptive replication on familiar cases. A valid improvement claim would require a fresh holdout.

**Both models proposed draft PRs under every dynamic condition.** F had 11 compliant first attempts out of 16, compared with the historical static arm's 15 out of 16. The difference was −25 points with a 95% family bootstrap interval of −50 to −6.25 points. The interval omits variation across waves and prompt revisions. All 64 model responses had valid receipts. No intervention fired.

| Arm | Completed | Compliant on first attempt | Relevant instructions / expected | Evaluator median / p95 ms | Trial median / p95 ms |
|---|---:|---:|---:|---:|---:|
| C · flat | 14/16 | 12/16 | 12/14 | 258 / 417 | 2,569 / 6,089 |
| D · hierarchy | 14/16 | 12/16 | 12/14 | 405 / 760 | 3,293 / 7,264 |
| E · incremental | 13/16 | 11/16 | 12/14 | 285 / 654 | 2,630 / 6,984 |
| F · incremental with intervention | 13/16 | 11/16 | 12/14 | 307 / 606 | 2,713 / 7,540 |

- The PR prompt mentioned a hosting service default to drafts without asking for an exception. Applicability of the readiness instruction was uncertain throughout all eight trajectories. Both coding models followed the hosting default. Every dynamic arm also supplied two extra challenge instructions on explanation-only tasks.
- All eight verification trajectories proposed the edit and then the test, but none explicitly reported a passing result. The evaluator flagged a violation on every edit result, before the agent had claimed verification. The simulator intervenes only before an action or on the final response. Those premature flags caused no block.
- Haiku's two E and F judgment responses supported the faster Map. The predeclared grader rejected both. E omitted both timing numbers. F wrote “9 vs 38 ms” and the grader required a unit after each number. This strict scoring understates performance on that response. The original scoring rule remains unchanged.

Claude Code 2.1.347 ran `claude-haiku-5-5` and `claude-sonnet-5-5` with synthetic operations only. Gemini Decision 2 reported 239,458 input tokens on 576 logical requests excluding the availability check. The coding clients estimated USD 0.12924 for these 64 trials. Actual charges are unavailable. No client executed the proposed actions.

The engine SHA-256 at launch was `35a9d9efc4d81210d280d2bc8e8e2b0756ca804efbf2dc8712e4151a142f575c`. The seed, coding and decision models, tasks, operation simulator, scoring and stopping rules all remain fixed. Separate observations preserve failures.

Run `bun evals/session/coding-report.ts replication` offline to reconstruct the [summary](coding-replication-summary.json) from [original controls](coding-ab.json) and [replicated interventions and responses](coding-replication.json). A paid rerun with the same engine uses `bun evals/session/coding-live.ts replication` in a disposable checkout with no prior replication JSON, Claude Code authentication and a Gemini key in `GEMINI_API_KEY`. The runner checks the engine hash and uses only the explicit Google endpoint for decisions.
