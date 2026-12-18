# Decision requests in traces

December 18, 2026 · Bun 1.4.4 · Trace changes following `50b3ac5` · [Design](../../docs/design.md#phased-implementation-plan)

**All ten HTTP attempts matched the loopback server's request digests and statuses.** The [transport exercise](provider-traces.ts) used the production decision adapter, SQLite answer cache and two real shell selectors in a temporary directory. The endpoint was local and the scores were synthetic. The [observations](provider-traces.json) cover parts of AC 0.1, 1.3 and 6.2. They measure the transport records before dashboard storage.

| Exercise | Observed |
| --- | --- |
| Grouping | Eight logical asks, nine provider requests, ten attempts including a 503 followed by a 200 |
| Split and duplicate | The first provider received 64 and three questions. Questions 3 and 67, indexed from zero, shared one answer. Both went to the second provider and combined to 0.69. |
| Cache | Six hits and four padding questions on a partial hit. The fully cached call sent no requests. |
| Gaps | Oversize, refusal, missing answer, access denial and interruption remained visible. The five concurrent calls stayed in their own traces. |
| Selectors | An empty selector succeeded and a second selector exited with an error. Neither produced findings. |
| Privacy | No credential, private endpoint or provider error-body marker appeared in a model record. This check covers those three fields only. Question text and shared evidence can contain project content. |

The comparison checks the exact multiset of SHA-256 body digests and response statuses including a timed-out request with no response. It compares returned scores with the trace and checks the per-provider index mapping. Durations and local endpoint addresses are excluded from the published observations.

## Replay compatibility

The trace revision adds [decision](decision-source.ts), [prefix](prefix-archive.ts), [intervention](correction-replay.ts) and [incremental](incremental-sources.ts) source pairs. Each matches a specific archived source to a specific replay revision. Ordered batch and outcome checks still run. The original ledgers, recorded timings and study thresholds are unchanged. Reproducing a study also reproduces its misses.

| Archived study | Replay result |
| --- | --- |
| [Decision model](decision-report.md) | 9,183 questions in 382 recorded requests. The regenerated report and pricing calculation matched byte for byte. |
| [Prefix comparisons](prefix-comparison.md) | All seven cohorts reproduced 357 prefixes, including the 97 scoped assessments. |
| [Corrections](correction.md) | All 30 trials reproduced 157 events, 153 batches, 15 interventions, four linked resolutions and two invalid receipts. |
| [Incremental matching](incremental.md) | Five cohorts reproduced 688 assessments. Full and incremental evaluation using the same recorded scores agreed on 288,000 rule decisions across three parity checks. |
| [Overlapping branches](branch-report.md) | All 100 pairs reproduced the published report byte for byte. |
| [Live discovery](actor-holdout.md) | Ten cohorts reproduced 1,128 comparisons, including reused development cases. The independent 96-prompt study retained its eight missed methods. |

## Reproduction

Run from the repository root without provider credentials. The first command starts a temporary loopback server. The remaining commands use recorded inputs and answers.

```sh
set -eo pipefail
bun --no-env-file evals/session/provider-traces.ts | diff -u evals/session/provider-traces.json -
for report in decision-report pricing prefix-comparison branch-report
do
  bun --no-env-file "evals/session/$report.ts" | diff -u "evals/session/$report.md" -
done
for cohort in original repeat fresh final final-fresh scoped scoped-fresh
do
  bun --no-env-file evals/session/prefix-trial.ts replay "$cohort"
done
bun --no-env-file evals/session/correction-replay.ts
bun --no-env-file evals/session/correction-report.ts | diff -u evals/session/correction-summary.json -
for cohort in initial holdout confirm
do
  bun --no-env-file evals/session/incremental-parity.ts "$cohort"
done
bun --no-env-file evals/session/incremental-regressions.ts
for cohort in calibration confirmation regression fresh recheck final mixed-known feature-holdout mixed-actor-known actor-holdout
do
  bun --no-env-file evals/session/live-discovery.ts "$cohort"
done
```
