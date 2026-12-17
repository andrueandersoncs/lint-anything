# Independent review of incremental matching

December 17, 2026 · AC 4.2 and 4.4 · Gemini Decision 2 · Bun 1.4.4 · base 3344cd8

**I sign off on the [final measurements](#final-study-review) and the decision to keep full traversal as the default.** Reusing unchanged prompt matches saved substantial assessment time on the measured workload. A full traversal exceeded five seconds, which disqualifies the comparison under the rule set before scoring. The prototype stays experimental.

## Interim review of the first two comparisons

**Both comparisons cleared the timing, p95 and estimated cost bounds. Both failed the full decision rule.** Each had shared errors on required instructions and one assessment over the five-second application budget. I recommend retaining full traversal on this evidence. The measurements concern two events with unchanged prompt evidence in a 1,000-leaf graph. They cannot establish optimality across other workloads, real coding performance or elapsed time in a desktop app.

I inspected each prospective schedule and independently extracted the required module IDs from the generated prompts before that study ran. Each had 48 distinct subjects, 16 pairs per profile and eight pairs per profile and order. Each arm owed 64 instructions on prompts and none on the subsequent reads. The revised study assigned exactly three “Handle” prompts per applicable profile and order. After scoring I recalculated the totals and intervals directly from the two ledgers, checked the reports and ran the ordered replay offline. My review made no provider calls.

## Measurements

D evaluates the hierarchy in full. E reuses complete matching batches when the question inputs are identical. Both retain fresh compatibility and compliance checks. The [initial study](incremental-report.md) and [revised holdout](incremental-holdout-report.md) used different task cohorts and conditions. Each row below retains its own failures.

| Measure | Initial | Revised holdout |
| --- | ---: | ---: |
| Elapsed assessment seconds, D / E | 82.363 / 35.556 | 72.431 / 39.733 |
| Reduction with paired 95% interval | 56.8% [39.2%, 71.9%] | 45.1% [38.6%, 51.6%] |
| Change in p95 prefix latency, ms | −174.0 [−645.4, −53.3] | −329.7 [−506.7, +73.9] |
| Change in estimated USD per 1,000 events | −1.817 [−2.093, −1.587] | −1.407 [−1.455, −1.315] |
| Logical provider requests, D / E | 509 / 284 | 392 / 219 |
| Input tokens, D / E | 3,517,159 / 1,772,903 | 2,724,116 / 1,373,275 |
| Reused match scores in E | 9,584 | 6,584 |
| Exact prefixes per arm | 90/96 | 80/96 |
| Applicable IDs found per arm, both events | 118/128 | 92/128 |
| Timely instructions per arm | 59/64 | 46/64 |
| Overdue assessments, D / E | 1 / 0 | 1 / 0 |

All observed live decision digests agreed across arms at the same prefix in each study. The [separate parity check](incremental-parity.ts) reconstructed D on E's recorded answers and reproduced 96,000 leaf decisions per study, including guidance, replies and state transitions. Neither arm produced a premature pass, a violation or an extra instruction. No scores or usage counts were missing. The shared failures still count against exactness. D and E used the same matching conditions, and the over-budget observations include answers obtained after the live cutoff.

## What failed

In the [initial ledger](incremental-observations.json), all five missed modules reached their leaf questions. All scored in the uncertainty region between 0.2 and 0.8. The ice rink scored 0.7744, bird survey 0.7024, 0.6544 and 0.6540, and chess engine 0.7958. All three prompts began with “Handle”. That association alone cannot identify why the provider scored them this way.

The [revised conditions](incremental-revision.md) subsequently passed all 96 development prefixes and all 16 named-module control prefixes in E. On the [fresh ledger](incremental-holdout-observations.json), both arms delivered all 24 instructions on the twelve “Handle” tasks. They delivered only 22 of 40 requested instructions on the other twenty applicable tasks. The 18 misses per arm at the first prompt also recurred on the read.

| Failure at the prompt | Missing instructions per arm | Evidence |
| --- | ---: | --- |
| Area pruned | 2 | Community garden parents for plot and trellis scored 0.0556 and 0.0793. Neither leaf was asked. |
| Reached leaf scored at most 0.2 | 8 | Three theme park targets, the remaining community garden target, one water utility target and three swim meet targets scored from 0.0138 to 0.0697. |
| Reached leaf scored between 0.2 and 0.8 | 8 | Sticky notes, balloon festival, three gymnastics meet and three factory conveyor targets scored from 0.3245 to 0.7879. |

No fresh flat comparison identifies how the two pruned leaves would have scored independently. The second study's new prompts include feature descriptions such as “Display wait times in minutes” and “Resume from the last saved position”. Making the software implementation context explicit in the rules is a reasonable hypothesis to test. The two cohorts alone cannot attribute the change in accuracy to any wording.

## Deadline sensitivity

The full traversal took 23,268.35 ms on the crossword editor prompt in the first study, including 22,806.90 ms for a 900-question batch. The revised study had a 5,784.33 ms full traversal on the robot simulator read, including 4,772.68 ms for a 300-question batch. The records do not establish the cause of the waits. Neither paired E assessment breached the deadline.

The following are **post-hoc diagnostics**. They cannot replace the original estimates or waive any failure. Capping is an arithmetic sensitivity check. A real timeout could change the response and subsequent execution. Also, missed matches can reduce work by eliminating later compliance questions. E sent no request on 19 initial reads and 24 revised reads, including 16 routine reads in each study. The last row checks sensitivity to both sources of distortion.

| Diagnostic | Initial pairs | Initial reduction [95% interval] | Revised pairs | Revised reduction [95% interval] |
| --- | ---: | ---: | ---: | ---: |
| Cap every prefix at 5,000 ms | 48 | 44.5% [39.2%, 51.0%] | 48 | 44.5% [38.5%, 50.4%] |
| Omit the entire pair with an overrun | 47 | 41.0% [38.7%, 43.2%] | 47 | 42.5% [37.4%, 47.6%] |
| Omit all pairs with an overrun or an incorrect prefix | 44 | 40.4% [38.1%, 42.6%] | 39 | 38.7% [33.7%, 43.7%] |

## Guardrails for a final study

1. Treat both published cohorts as development cases. Specify the software interpretation before scoring, keep the original task text and labels, and require exact agreement on both previous cohorts and the eight controls before opening another holdout. Preserve all unsuccessful revisions.
2. Freeze a single new independent sample and the complete analysis before live measurement. Keep the same thresholds, timeout veto, token budget, balanced arm order and paired analysis. Ask a separate author for varied software behavior requests. Retain difficult phrasings and verify silence for read-only mentions, negations and illustrative module IDs.
3. End the planned comparison after this sample regardless of outcome. Keep estimates separate and publish every miss and overrun. A later success applies only to the revised conditions and specified workload. The intervals describe individual experiments, without adjustment for selecting among successive revisions.
4. Require deterministic invalidation and [installed multi-process checks](incremental-hooks.md) before considering any default change. Reuse requires identical projected inputs. These trials provide no evidence of speed gains when every event changes the relevant evidence.

## Final study preflight

**Proceed with one scheduled comparison.** Before provider scoring I verified the [amendment](incremental-confirmation.md), [rule wording](incremental-software.ts), [fresh tasks](incremental-confirm.ts), [runner](incremental-trial.ts) and [analysis](incremental-report.ts). The offline plan produced 192 events with source SHA-256 `d812a3038af0062c0b60893da22c33af9c180912b1fa03df65f814f679901540`. The decision on runtime use depends on the outcome.

- The [planning wording](incremental-planning.json) passed the first 38 development prefixes. The [remaining cases](incremental-remaining.json) revealed an extra match on both fishing journal prefixes. The user named `catch-70`, `line-78` and `lure-99`. The matcher also selected `line-99`. The amendment requires the whole ID as one unit. It leaves the timing and quality thresholds unchanged.
- I independently compared the [amended development ledger](incremental-complete.json) with all previous labels and reran its offline reconstruction. All 208 prefixes from 104 sessions were exact. E sent 128 instructions on prompts and zero on reads. The eight named-module controls stayed silent. The longest assessment took 1,235 ms. Gemini reported 3,552,293 input tokens. None of these observations enters the fresh comparison.
- The final schedule has 48 new subjects, tasks and routine prompts without duplicate subjects or repeated active or control prompts from the two earlier cohorts. Each block covers all six profile and order combinations. Every graph validates with 1,000 leaves and prompt-only match evidence. I extracted all 64 target IDs from the 32 directives and agreed with all 16 silent controls. Each arm owes 128 matches across both events and 64 disclosures on prompts alone. Four scheduled directives begin with “Handle” and name ten targets. The schedule makes no special assignment by verb.
- The runner targets Gemini Decision 2 directly, rejects an existing ledger and guards each request batch against a ten-million reported input token budget. At the [assumed paid rate](pricing.md) that budget corresponds to $1 before any unreported retry usage. The transport timeout remains 90 seconds per batch. Any prefix above five seconds disqualifies the study. The paired analysis still requires exact outcomes, complete usage, the 20% lower bound, the +500 ms p95 and +$0.01 per 1,000 event upper bounds and all original quality checks.

## Final study review

I checked the [final ledger](incremental-confirm-observations.json) against the preflight fingerprint and the [frozen protocol](incremental-confirmation.md). All 192 observations were present in the scheduled order. I recalculated the outcomes, timings, usage and paired intervals independently. The [report](incremental-confirm-report.md) also reproduced exactly offline.

| Analysis | Pairs | Reduction in total assessment time | Paired 95% interval |
| --- | ---: | ---: | ---: |
| Prespecified, every observation | 48 | 64.5% | 35.2% to 81.3% |
| Post hoc, cap each prefix at 5,000 ms | 48 | 41.6% | 35.2% to 49.4% |
| Post hoc, remove both arms and both events of the affected pair | 47 | 37.2% | 34.5% to 39.7% |

**One full traversal exceeded the deadline.** On the drum sequencer read, D took 45,853.41 ms. Of that, 45,258.58 ms elapsed in the ten-question parent batch. The ledger cannot explain that wait. E reused the unchanged parent and leaf scores, requested two fresh verdicts and took 161.60 ms. E's slowest assessment across the study took 1,370.48 ms. D completed 95 of 96 prefixes within five seconds and E completed all 96. The late answer counts toward eventual exactness only. A live hook would time out. D had the only overrun in each of the three studies. These observations cannot establish a general difference in timeout rates.

**All eventual outcomes matched the labels.** Each arm returned 96/96 exact prefixes, found all 128 required matches, and sent all 64 instructions on the prompts with no extras or repeats. Neither arm pruned a target, produced a premature pass or reported a violation. Every paired live decision digest agreed. Replaying full traversal on E's recorded answers reproduced all 96,000 leaf decisions and 64 disclosures.

E took less total time in every domain. Across the full sample, D took 104.265 seconds and E took 37.039 seconds. The long D wait magnifies that difference. Both sensitivity intervals still clear the 20% lower bound. The median first prompt took 543.1 ms in D and 583.4 ms in E. The median read took 716.9 ms in D and 146.6 ms in E. Pooled p95 changed by +33.1 ms (95% interval −178.3 to +116.6 ms), within the +500 ms limit. The evidence supports savings on the subsequent read when matching inputs stay identical.

E reused 6,784 match scores. Logical requests fell from 448 to 256 and reported input tokens from 3,362,150 to 1,697,620. All scores and usage were present. The [estimated Gemini decision cost](pricing.md) changed by −$1.733885 per 1,000 events (95% interval −$1.735464 to −$1.732374), within the +$0.01 limit. The combined estimate was $0.505977. Actual billing remains unknown. No coding agent was part of these timings or costs.

I also compared the [installed process records](incremental-hooks.md). With simulated provider responses the two runs of 30 handlers had the same behavior digest, one denial and one correction. Match questions fell from 3,200 to 1,860. Compatibility, verdict and secondary counts stayed at 56, 85 and two. This supports the tested reuse and invalidation behavior across processes. Desktop speed, changing match evidence and other rule distributions remain outside the live comparison.

The deadline was the only failed requirement in the final sample. Neither sensitivity check changes that decision. The three studies remain separate, with no further tuning or resampling of tasks for a new decision.

## Reproduction

From the repository root the following commands require neither a provider key nor network access.

```sh
bun --no-env-file evals/session/incremental-report.ts | diff -u evals/session/incremental-report.md -
bun --no-env-file evals/session/incremental-report.ts holdout | diff -u evals/session/incremental-holdout-report.md -
bun --no-env-file evals/session/incremental-regressions.ts
bun --no-env-file evals/session/incremental-parity.ts
bun --no-env-file evals/session/incremental-parity.ts holdout
bun --no-env-file evals/session/incremental-development.ts replay complete
bun --no-env-file evals/session/incremental-trial.ts plan confirm
bun --no-env-file evals/session/incremental-report.ts confirm | diff -u evals/session/incremental-confirm-report.md -
bun --no-env-file evals/session/incremental-parity.ts confirm
```

I grouped four rows per domain using the [schedule](incremental-plan.ts). Time reduction is one minus total E time divided by total D time. Latency and [cost](pricing.md) differences are E minus D. I used nearest-rank p95 over all prefixes, including zero-call reads. For each sensitivity check I capped prefix times or excluded whole pairs as indicated, then restarted the [protocol](incremental-protocol.md) generator at 71491. Each of 10,000 draws resampled the retained domains with replacement in each of six profile and order strata, keeping each stratum at its retained size. Sorted draws 250 and 9,750 give the interval endpoints. Removing failed domains changes the task mix, so those rows describe selected subsets only.
