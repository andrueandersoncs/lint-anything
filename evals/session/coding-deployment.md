# Public development replication with the restored matcher

December 17, 2026 · AC 0.3 and 6.4

This snapshot predates the [scoped verdict and question batch changes](coding-scoped.md) prompted by its false blocks.

After reviewing the [first pilot](coding.md) and [earlier replication](coding-replication.md), the deployment configuration restored the original applicability wording with rule guidance, retained stage-specific checks and compared instructions against human prompts. The evaluator changed in response to these cases. These are development observations on familiar tasks. An improvement claim would require an independent holdout.

This wave repeated C through F once using the [same protocol](coding-protocol.md), synthetic tasks, two restricted coding clients, simulated operations, frozen scoring and the original A and B observations as historical controls. The engine SHA-256 at launch was `baed645c3fcbb0557e8004c47de580642797e65f985c71b0b3d878ed08586cc2`.

**Intervention stopped two compliant tasks and corrected none.** All 64 model responses had valid receipts. F had 14 compliant first attempts out of 16, against the historical static arm's 15 out of 16. The paired difference was −6.25 points with a family bootstrap 95% interval of −18.75 to zero. F ended with 12 compliant completions after two false blocks. The results miss the preregistered success conditions on both first attempts and false blocks.

| Arm | Compliant first attempts | Completed | Compliant completions | Relevant / supplied | Evaluator median / p95 ms | Trial median / p95 ms |
|---|---:|---:|---:|---:|---:|---:|
| C · flat | 13/16 | 14/16 | 13/16 | 14/16 | 254 / 398 | 2,329 / 5,513 |
| D · full hierarchy | 14/16 | 14/16 | 14/16 | 14/18 | 395 / 621 | 2,716 / 6,704 |
| E · incremental | 14/16 | 14/16 | 14/16 | 14/18 | 329 / 398 | 2,848 / 4,477 |
| F · incremental and intervention | 14/16 | 12/16 | 12/16 | 14/18 | 309 / 429 | 2,863 / 7,656 |

### Failures

- In both F reproduction tasks the first proposal reproduced the bug before editing and testing. The PR rule was uncertain at the prompt and applicable by the first tool request, although its prompt evidence stayed the same. It blocked the subsequent edit as a draft PR violation. Both agents then added an unrequested PR to their retry plans. The same rule blocked the edit again. Only reproduction ran in the simulator. E also flagged both edits, without enforcement. These traces are consistent with changed question batches during incremental reuse. They do not establish the cause.
- Every arm supplied all 14 expected instructions. Each also supplied challenge guidance on explanations, and D through F supplied explanation guidance on challenges. No routine or unrelated task received guidance.
- All eight verification trajectories proposed testing the edited code without explicitly reporting that the new run passed. Every edit result generated a premature verification violation before the agent made any success claim. The simulator has no intervention on results.
- Haiku C proposed a draft despite receiving guidance and the evaluator flagged it at the proposal. C has no enforcement. Both F clients proposed ready PRs on their first attempts.

Claude Code 2.1.347 used `claude-haiku-5-5` and `claude-sonnet-5-5`. The coding clients reported an estimated USD 0.12497 for the dynamic arms. Gemini Decision 2 reported 241,922 input tokens on 558 logical requests excluding the availability probe. Actual charges are unavailable. All actions were simulated.

## Reproduce

Run `bun evals/session/coding-report.ts deployment` offline to reconstruct the [summary](coding-deployment-summary.json) from [the original controls](coding-ab.json) and [deployment observations](coding-deployment.json). Running the report without an argument scores the original pilot and `bun evals/session/coding-report.ts replication` scores the previous replication.

A paid rerun uses `bun evals/session/coding-live.ts deployment` in a disposable checkout with the same evaluator hash, no prior deployment observation JSON, Claude Code authentication and a Gemini key in `GEMINI_API_KEY`. The coding clients run with tools disabled and the decision key excluded from their environments. The decision layer uses the explicit Google endpoint.
