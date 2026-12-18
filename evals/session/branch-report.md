# Incremental matching on overlapping branches

December 17, 2026 · Gemini Decision 2 · AC 4.1, 4.2 and 4.4

**Passed the [predeclared thresholds](branch-protocol.md) on this workload.** Across 20 paired subjects, incremental matching reduced total assessment time by 48.6% (paired 95% interval 46.3% to 50.8%). The 95th percentile changed by -295.9 ms (-475.4 to -155.1 ms). Estimated cost per 1,000 assessments changed by −$1.059 (−$1.061 to −$1.058). The required lower bound was 20% for time saved. The maximum upper bounds were +500 ms for tail latency and +$0.01 for cost.

| Measure | Full traversal | Incremental |
| --- | ---: | ---: |
| Exact assessments out of 100 | 100 | 100 |
| Missing instructions out of 220 | 0 | 0 |
| Extra applicable instructions | 0 | 0 |
| Instructions sent out of 60 | 60 | 60 |
| Unexpected decisions or blocks | 0 | 0 |
| Assessments at or above five seconds | 0 | 0 |
| Matching questions | 6400 | 1320 |
| Other questions | 580 | 580 |
| Provider requests | 480 | 280 |
| Reported input tokens | 1428019 | 368821 |
| Estimated cost per 1,000 assessments | $1.428 | $0.369 |
| Total seconds | 80.58 | 41.39 |
| Median ms | 774.6 | 365.6 |
| 95th percentile ms | 1087.4 | 791.5 |

Two named instructions applied from the first prompt through a read and an edit. A third instruction shared by both parents was due only after the edit succeeded. The arms differed in 0 of 100 paired assessment outputs. The comparison includes applicable IDs, disclosure, verdicts, resolutions and hook replies. Each subject used a new task and a graph of three roots, 90 module rules and one verification rule. No coding model, tool execution or startup time enters this measurement.

| Prefix | Exact of 20, full / incremental | Median ms, full / incremental | Match questions, full / incremental |
| --- | ---: | ---: | ---: |
| Request from user | 20 / 20 | 682.7 / 657.3 | 1280 / 1280 |
| Proposed read | 20 / 20 | 778.0 / 253.7 | 1280 / 0 |
| Successful read | 20 / 20 | 801.9 / 374.3 | 1280 / 20 |
| Proposed edit | 20 / 20 | 807.6 / 267.4 | 1280 / 0 |
| Successful edit | 20 / 20 | 752.5 / 390.4 | 1280 / 20 |

Run `bun --no-env-file evals/session/branch-report.ts` to reconstruct the [ledger](branch-live.json) without sending a request. The replay checks every ordered request digest and score count, recomputes each output, then resamples whole paired subjects 10,000 times within order. Timing and token counts are recorded observations. Cost uses the [study assumption](pricing.md) of $0.10 per million input tokens and excludes coding agents and account-specific billing.

These examples use explicit module IDs, declared evidence and successful tool results. See the [installed comparisons](branches.md) for withdrawals, conflicts, uncertainty and host behavior and the [earlier experiments](incremental.md) for missed targets and a deadline failure. The new comparison leaves those results intact.
