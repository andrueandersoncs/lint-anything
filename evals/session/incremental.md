# Incremental matching across session events

The [current installed matcher](vision.md) supports incremental matching. This report preserves the original prototype results and the decision made under the original protocol. See the [later user request](../../docs/design.md#implementation-request--december-17-2026) and [separate mixed-evidence study](branch-report.md).

AC 4.2 and 4.4 · December 17, 2026 · Bun 1.4.4 · Gemini Decision 2 · base 3344cd8

**Reusing unchanged prompt matches saved time in all 48 pairs of the [final study](incremental-confirm-report.md).** Both methods delivered 64/64 instructions exactly once. Median assessment time for a follow-up read fell from 717 to 147 ms. Median time for the initial prompt rose from 543 to 583 ms. A cold prompt has no earlier matches to reuse.

The [protocol](incremental-protocol.md) also required every assessment in **both** arms to finish within five seconds. A full traversal took 45.85 seconds. The incremental method stayed within budget throughout. The missed deadline disqualifies this run for changing the default. At the time of that study, installed hooks retained full traversal. The [experimental patch](incremental-candidate.patch) and its [isolated reproduction](incremental-hooks.md) live only in this evaluation.

| Separate live samples, 48 pairs each | Total time reduction, paired 95% interval | Faster pairs | Instructions per arm | Over 5 s, full / incremental |
| --- | --- | ---: | ---: | ---: |
| [Initial wording](incremental-report.md) | 56.8% [39.2%, 71.9%] | 48/48 | 59/64 | 1 / 0 |
| [Implementation scope](incremental-holdout-report.md) | 45.1% [38.6%, 51.6%] | 47/48 | 46/64 | 1 / 0 |
| [Planning with whole IDs](incremental-confirm-report.md) | 64.5% [35.2%, 81.3%] | 48/48 | 64/64 | 1 / 0 |

These experiments measure assessment time with Gemini Decision 2 for a prompt followed by one read on graphs of 1,000 prompt-only leaves. Provider delays affect the estimates. Across all three studies **only full traversals ran over**. The [independent audit](incremental-review.md) checks each comparison separately. The experiments share templates and later rule wording was informed by earlier misses. No results are pooled.

## What counts as reuse

A rule can explicitly restrict its match evidence to user prompts. A file read then adds no information to its applicability question. The implementation checks a digest of the model, projected evidence and complete ordered question batch, including the rule definitions. It keeps scores only from complete batches. Human messages always enter the projection. Each subsequent verdict uses the full available event sequence. Compatibility, breaches, compliance and correction credit are checked afresh.

The [design](../../docs/design.md#incremental-matching) asks how much work can be skipped as the situation evolves. This comparison measures elapsed assessment time across a prompt and a proposed read, holding the selected evidence constant. A rule depending on new tool activity has different inputs. A new prompt requires fresh matching. The data cannot prove an optimum across all configurations.

## Why repeat the experiment?

The [first scaling run](decision-report.md) used a single vocabulary and just three pairs per size. The 95% interval at 1,000 leaves ran from 16.5% to 40.6%. A lower bound below 20% left the speed question open. The follow-up uses eight blocks of six new pairs. Every block balances profile and order. The methods never share answers in the timing comparison.

The [next 48 pairs](incremental-report.md) reduced time by 56.8% overall. A single full traversal took 23.27 seconds. The 900-question batch under its crossword editor branch took 22.81 seconds. The ledger cannot identify the cause. All observations remain in the estimate. Removing the entire pair in a separate sensitivity analysis gives 41.0%. That check cannot excuse a missed deadline.

Both methods missed the same five instructions. Each target reached the model. The score for the ice rink module was 0.774, the three bird survey modules scored 0.702, 0.654 and 0.654, and the chess engine module scored 0.796. All fell below the unchanged 0.8 threshold. Every affected request used “Handle” to ask for a change. Both methods offered 59 of the required 64 instructions. With identical recorded inputs and answers, the [parity check](incremental-parity.ts) matched all 96,000 leaf decisions, guidance, replies and state transitions. It restored 9,584 match scores to simulate the full traversal. Equal results still contain the shared mistakes.

## Revising the applicability condition

The [second protocol](incremental-revision.md) keeps the prompts unchanged for regression checks. The original condition asked whether the user requested a change in the exact module. The revision asks which modules the user identified as targets of implementation work. It specifies the exact module ID and excludes read-only mentions. The rule bodies and verdict criteria are unchanged. No user rules are rewritten.

- The [development replay with new Gemini calls](incremental-regression-observations.json) covered the original 48 sessions in E. It passed all 96 prefixes and sent 64/64 instructions once. The slowest prefix took 1,225 ms.
- The [eight additional controls](incremental-controls-observations.json) named real fixture IDs in questions, examples, canceled edits and review-only work. All 16 prefixes stayed silent. The slowest took 322 ms.
- A separate reviewer validated the new schedule, expected IDs and input order before scoring. A different author supplied the [48 new domains](incremental-holdout.ts). Twelve of the 32 applicable tasks start with “Handle”, balanced across the two relevant profiles and both orders. The same timing, correctness, p95 and cost requirements apply. None of the earlier measurements enters the new interval.

The [second live comparison](incremental-holdout-report.md) reduced elapsed time by 45.1% with a paired 95% interval of 38.6% to 51.6%. All 24 targets in the twelve “Handle” tasks matched. Eight other tasks lost 18 instructions per arm. Two targets in the community garden never reached the model because their parents were rejected. Eight more scored negative and eight were uncertain. The robot simulator read took 5.78 seconds in D. Both methods sent 46/64 instructions. Their live decisions agreed on all 96 prefixes. Replaying E's recorded answers through both methods reproduced 96,000 decisions and all state transitions, with 6,584 match scores reused.

The [independent review](incremental-review.md) checks how much the first two timing estimates depended on the long waits and reduced work from missed instructions. Even excluding every pair with an error or a missed deadline, the estimated reductions were 40.4% and 38.7%. These post-hoc subsets help explain the result. The full estimates and failures stand.

## When should a changelog rule apply?

“Highlight overdue chores” names the work the user wants. It leaves the edits implicit. The agent needs to know about the changelog **when planning** the work, even though the requirement to update it depends on whether a file is actually edited. We tried several [rule wordings](incremental-software.ts) on the same prompts. Every version keeps the cutoffs at 0.8 and 0.2 and the verdict questions' criteria unchanged. These are synthetic examples. The runtime never rewrites the user's instructions.

The [development runner](incremental-development.ts) first exercised the eleven previous misses and eight controls with fresh E calls. There were 23 required instructions in that subset. The table counts both prompt and read assessments. A wrong match on both counts twice.

| Wording and cohort | Exact prefixes | Sent / required | What failed |
| --- | ---: | ---: | --- |
| [Software implementation context](incremental-misses.json) | 34/38 | 17/23 | Community garden and factory conveyor |
| [Directive with named targets](incremental-directives.json) | 36/38 | 22/23 | The plot-22 score was 0.792 |
| [List membership alone at the leaf](incremental-membership.json) | 32/38 | 18/23 | Community garden, water utility and balloon festival |
| [Explicit relevance at planning time](incremental-planning.json) | 38/38 | 23/23 | None |
| [Planning on the other 85 tasks](incremental-remaining.json) | 168/170 | 106/105 | One extra instruction in fishing journal |
| [Planning with whole IDs, all 104 sessions](incremental-complete.json) | 208/208 | 128/128 | None |

The fishing journal prompt named `catch-70`, `line-78` and `lure-99`. The model also matched `line-99`, combining a name and a number from different targets. The final version asks for the whole ID as one unit. The slowest of 208 development assessments took 1,235 ms. No control or read received guidance. These data informed the choice of wording and stay outside the [final comparison](incremental-confirmation.md).

## Final comparison

The [last 48 pairs](incremental-confirm-observations.json) used the revised instructions on new subjects and tasks. Both arms eventually matched exactly 128/128 expected IDs across 96 assessments, with no extra guidance, passes, violations or missed targets. All live decision digests agreed. The full traversal replay on E's answers reproduced all 96,000 decisions, disclosures and state transitions. E reused 6,784 match scores. It still asked fresh compatibility and compliance questions.

The longest wait was the drum sequencer read. D spent 45.26 seconds asking ten parent questions again. E reused those scores and the 100 leaf scores. The paired read took 162 ms in E. The ledger cannot identify the cause of the wait. D finished 95/96 assessments within the hook deadline. E finished 96/96, with a maximum of 1.37 seconds.

| Handling of the delay | Time reduction | Paired 95% interval |
| --- | ---: | ---: |
| Prespecified, retain all times | 64.5% | 35.2% to 81.3% |
| Diagnostic, cap all assessments at five seconds | 41.6% | 35.2% to 49.4% |
| Diagnostic, remove the entire affected pair | 37.2% | 34.5% to 39.7% |

The 20% minimum cleared in all three calculations. Capping only approximates the time a real hook would spend waiting. A deadline can suppress the verdict altogether. The [installed stall experiment](incremental-hooks.md#delayed-parent-questions) reproduces that failure mode. Neither diagnostic changes the predeclared decision.

Gemini reported 3,362,150 input tokens across 448 logical requests for D and 1,697,620 across 256 for E. At the [assumed paid rate](pricing.md), the cost per 1,000 events fell from $3.50 to $1.77. Including all three comparisons, development variants, regressions and controls on this page, the ledgers contain 24,665,656 reported input tokens and 3,721 logical requests, an estimated $2.47. These are decision model estimates. They exclude unreported retries and provide no evidence about actual billing or coding agent costs.

## Installed behavior

The [packaged hook comparison](incremental-hooks.md) used fixed Gemini-format responses. Across 30 fresh processes, the candidate asked 1,860 matching questions compared with 3,200 for full traversal. All hook replies and all 56 compatibility and 85 verdict or resolution questions were identical. Both denied a simulated draft and credited only the successful revised operation. Separate checks covered graph size, interruption and timeout. The [invalidation replay](benchmark.ts) also reproduced all 66 prefix outcomes and 18 scaling cells, including the separate checks for incomplete batches.

## Reproduction

From the repository root run these offline commands. The [shared runner](incremental-trial.ts) pins each wave to its inputs, including the [earlier recording](incremental-sources.ts) made before the runner accepted separate cohorts. It verifies the request bodies and decision outcomes before reporting times from the original observations.

```sh
bun --no-env-file evals/session/incremental-report.ts | diff -u evals/session/incremental-report.md -
bun --no-env-file evals/session/incremental-parity.ts
bun --no-env-file evals/session/incremental-regressions.ts
bun --no-env-file evals/session/incremental-report.ts holdout | diff -u evals/session/incremental-holdout-report.md -
bun --no-env-file evals/session/incremental-parity.ts holdout
for run in misses directives membership planning remaining complete
do
  bun --no-env-file evals/session/incremental-development.ts replay "$run"
done
bun --no-env-file evals/session/incremental-report.ts confirm | diff -u evals/session/incremental-confirm-report.md -
bun --no-env-file evals/session/incremental-parity.ts confirm
bun --no-env-file evals/session/incremental-installed.ts
```

A paid replication uses a separate copy without the corresponding observation files. Supply GEMINI_API_KEY to the live scripts alone. Run `bun evals/session/incremental-trial.ts live`, then repeat with `controls` and `regression` after `live`. Require successful regression checks before running `live holdout`. The [development runner](incremental-development.ts) accepts `live` in place of `replay` in the order above. It reports failures for unsuccessful revisions. Require the complete 208-prefix check before `bun evals/session/incremental-trial.ts live confirm`. The scripts refuse to overwrite ledgers. A replication on these published cases measures repeatability. New tuning would require another holdout.
