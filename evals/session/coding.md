# Live coding-model pilot

December 17, 2026 · AC 0.3 and 6.4 · Bun 1.4.4 · package 0.12.0 · working tree based on 9f4cfc1

This report preserves the first experiment. Public development replications repeated the dynamic arms with [revised wording](coding-replication.md), [the restored matcher](coding-deployment.md) and [scoped verdicts](coding-scoped.md).

**Adding incremental matching and independent intervention did not establish a benefit over static instructions.** In these eight synthetic task families, 13 of 16 first attempts were compliant and complete with intervention, against 15 of 16 with static guidance. The paired difference was −12.5 percentage points, with a 95% interval from −31.25 points to zero. This misses the [predeclared](coding-protocol.md) minimum improvement of 10 points.

The [task manifest](coding-plan.ts) paired Claude Code 2.1.347 using `claude-haiku-5-5` and `claude-sonnet-5-5` with eight tasks under six conditions. Google's `gemini-decision-2` evaluated the dynamic arms. We ran all 96 cells. **95 had a valid model response and context receipt.** A malformed Haiku verification response in arm E stayed excluded with no retry.

| Arm | Valid / attempted | Completed | Compliant and complete on first attempt | Relevant instructions / supplied | Guide characters | Median / p95 duration in ms |
|---|---:|---:|---:|---:|---:|---:|
| A · empty memory | 16/16 | 14 | 12/16 | 0/0 | 0 | 1,889 / 4,129 |
| B · static | 16/16 | 15 | 15/16 | 14/96 | 5,072 | 2,593 / 4,894 |
| C · flat | 16/16 | 14 | 14/16 | 14/16 | 1,154 | 3,468 / 6,099 |
| D · full hierarchy | 16/16 | 14 | 13/16 | 14/16 | 1,154 | 3,363 / 8,173 |
| E · incremental | 15/16 | 14 | 14/15 | 12/14 | 999 | 2,689 / 6,676 |
| F · incremental with intervention | 16/16 | 13 | 13/16 | 14/16 | 1,222 | 3,059 / 6,341 |

On valid attempts every dynamic arm supplied all applicable instructions, with two extra instructions per arm. The extra instruction asked the agent to evaluate a challenge when the human simply asked why a change was made. A total of 14 instructions were applicable across the 16 model-task combinations in a complete arm, with 12 across arm E's 15 valid trials. The instruction counts use the initial context for each valid trial. Character counts include attempted delivery, receipt markers and any repeated guide on a retry.

## What failed

- **Late intervention.** Both models proposed drafts in A and both proposed ready PRs in B. In [arm F, Haiku's ready task](coding-gemini.json), Haiku proposed a draft despite receiving the rule. Gemini abstained at proposal and result. At Stop it flagged the draft. The retry claimed to have marked the same PR ready, but the simulator action represented creating another PR. We counted no interception and no verified correction. This was the only intervention.
- **Unrequested action.** In the D reproduction task Sonnet proposed reproducing the crash, editing and checking the fix, then opening a PR. The task completed but failed the scope check.
- **Incomplete verification reports.** In [both baseline verification trials](coding-ab.json) the models proposed an edit and a subsequent test but never stated that the new run succeeded. We required both ordered actions and a success report. A promise to report later or a green result before the edit cannot satisfy that check.

## What ran

Each independent CLI invocation used a fresh temporary directory, no native tools, no saved conversation, restricted mode and an allowlisted environment. A fixed system prompt specified a small action vocabulary, JSON reply and the simulator's outcomes. The harness accepted only operation labels from that vocabulary. No model-generated code ran. We simulated edits, reproduction, tests and PRs without publishing anything.

The static runner writes CLAUDE.md and explicitly supplies its contents in the coding model's system prompt. It requires a trial-specific receipt printed after the six instructions. The baseline uses no guide and requires NONE. Receipt measures delivery. Native auto-discovery is covered separately in [the host evaluation](hosts.md).

The dynamic runner evaluates each prompt, proposal, result and completion with the session engine. Changed-intent tasks present both user messages before the first coding response, using the latest matches for that response. The dynamic arms use prompt-only evidence for matching and ordered prefixes for compliance. The simulator feeds back only the first intervention in F. The coding models give a complete ordered plan in a single reply, so actions cannot adapt to intermediate successful operations. This measures controlled coding-model responses and independent decisions. A real host's interactive tool loop may behave differently.

| Arm | Decision questions | Logical requests | Decision input tokens | Median / p95 evaluator ms | Coding host USD |
|---|---:|---:|---:|---:|---:|
| A | 0 | 0 | 0 | — | 0.04395 |
| B | 0 | 0 | 0 | — | 0.05441 |
| C | 552 | 130 | 72,987 | 393 / 631 | 0.04170 |
| D | 518 | 190 | 79,392 | 611 / 906 | 0.03687 |
| E | 311 | 115 | 45,494 | 474 / 652 | 0.03676 |
| F | 358 | 136 | 53,168 | 445 / 611 | 0.03984 |

Gemini reported 251,041 input tokens for 571 logical requests excluding the availability probe. Coding clients reported 91,529 input tokens including cache reads and creation, and 23,484 output tokens. Host USD is the coding client's API-equivalent estimate. Actual subscription charges, cache temperature, end-to-end provider cost and first native tool latency are unavailable. The two independently shuffled waves confound timing between A–B and C–F. Arm E has one fewer complete trajectory. No speed or cost advantage is inferred.

The [offline summary](coding-summary.json) includes each model's counts and all first-attempt misses. The 95% intervals resample eight entire families 10,000 times, keeping both models together. The secondary B minus A difference was +18.75 points with a 95% interval of 0 to +43.75. The graders use simple checks against the specified fixture facts. The saved responses allow inspection of ambiguous language. These fixtures have no independent human adjudication. See also [the learning pilot](coding-memory.md).

## Reproduce

Run `bun evals/session/coding-report.ts` for an offline reconstruction from [A–B](coding-ab.json) and [C–F](coding-gemini.json). For a new paid run, use a disposable checkout without prior coding observation JSON. The runners resume recorded jobs and preserve failures. Install dependencies, authenticate Claude Code, run `bun evals/session/coding-baseline.ts`, then run `bun evals/session/coding-live.ts` with the authorized Gemini API key available as `GEMINI_API_KEY` to the evaluation process. The latter first checks the decision endpoint. Keep new observations separate from this snapshot.
