# Incremental matching with guidance at planning time

AC 4.4 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0 · base 3344cd8

**The live comparison did not clear all predeclared bounds.** Incremental evaluation reduced total assessment time by 64.5% with a paired 95% interval of 35.2% to 81.3%.

This [independent sample](incremental-confirm.ts) follows the [final protocol](incremental-confirmation.md). The [earlier comparisons](incremental-review.md) remain separate. Both arms ask whether a rule applies at planning time, before any edits.

The [protocol](incremental-protocol.md) fixes the workload, analysis and limits. Full traversal (D) and incremental traversal (E) ran once each per domain in balanced random order. All 1,000 leaves and every parent use prompt-only match evidence. A prompt is followed by a proposed file read. Both arms always check compatibility and compliance afresh. Timings cover assessment and provider wait, including request planning and measurement overhead. They exclude host startup, file I/O, unrelated learning and coding time.

## Paired decision

| Metric | Observed | Paired 95% interval | Required |
| --- | --- | --- | --- |
| Time reduction | 64.5% | 35.2% to 81.3% | At least 20% |
| Change in p95 across all prefixes (ms) | 33.1 | -178.3 to 116.6 | At most +500 |
| Change in USD per 1,000 events | -1.733885 | -1.735464 to -1.732374 | At most +0.01 |
| Change in recall | 0.0% | 0.0% to 0.0% | No decrease |
| Change in instructions sent | 0 | 0 to 0 | No loss |
| Additional violations | 0 | 0 to 0 | None |
| Additional premature passes | 0 | 0 to 0 | None |

Time reduction uses one minus the ratio of summed elapsed times. Other changes use E minus D. The 10,000 paired bootstrap draws resample whole domains within profile and order. Each draw includes 48 domains and both prefixes. The estimates apply to this balanced mix of synthetic tasks with shared templates. They do not establish a theoretical optimum or predict workloads with changing match inputs.

## Provider usage and outcomes

The [ledger](incremental-confirm-observations.json) contains 20800 questions in 704 logical requests across 416 sequential batches. Gemini reported 5059770 input tokens, an estimated $0.5059770 at the [standard paid rate](pricing.md). Actual billing and retry counts are unknown. No coding model was involved.

| Arm | Questions | Logical requests | Batches | Tokens | USD / 1,000 events | Total seconds | Reused match scores | Guidance characters |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D | 13792 | 448 | 256 | 3362150 | 3.502240 | 104.265 | 0 | 7687 |
| E | 7008 | 256 | 160 | 1697620 | 1.768354 | 37.039 | 6784 | 7687 |

| Arm | Exact prefixes | Applicable hits / required | Extra | Pruned targets | Instructions sent / required | Premature passes | Violations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D | 96/96 | 128/128 | 0 | 0 | 64/64 | 0 | 0 |
| E | 96/96 | 128/128 | 0 | 0 | 64/64 | 0 | 0 |

There were 0 prefixes with missing scores or usage and 1 over the 5 s application deadline. Pruned targets count expected leaves never reached by matching. Unlike the [earlier experiment](decision-report.md), this comparison omits the flat arm and cannot isolate causation for a routing miss.

## Latency and sensitivity

| Profile | Pairs | D prompt ms | E prompt ms | D read ms | E read ms | Time reduction |
| --- | --- | --- | --- | --- | --- | --- |
| all | 48 | 543.1 / 1141.7 | 583.4 / 1270.5 | 716.9 / 1206.4 | 146.6 / 329.9 | 64.5% |
| single | 16 | 543.1 / 668.8 | 583.4 / 846.4 | 716.9 / 45853.4 | 146.6 / 230.3 | 81.3% |
| shared | 16 | 989.0 / 1152.4 | 1012.9 / 1370.5 | 1098.6 / 1266.1 | 295.8 / 343.0 | 36.1% |
| routine | 16 | 142.5 / 249.5 | 164.3 / 226.1 | 147.3 / 247.4 | 26.1 / 37.3 | 37.2% |
| DE | 24 | 551.0 / 1040.5 | 586.6 / 1270.5 | 685.8 / 1206.4 | 145.6 / 312.2 | 74.8% |
| ED | 24 | 504.1 / 1150.4 | 557.0 / 1194.4 | 716.9 / 1203.6 | 154.1 / 329.9 | 39.0% |

Each latency cell gives median / p95, nearest rank. DE means full traversal ran first. ED means incremental traversal ran first. Profile and order breakdowns are descriptive. The confirmatory comparison uses all pairs, including reads with zero requests.

As a post-hoc sensitivity check, capping each prefix at five seconds gives a reduction of 41.6%. Omitting both sides of each affected pair gives 37.2%. Neither adjustment enters the decision above. The live hooks would time out on any such prefix.

## Exceptions

| Domain | Arm | Event | Expected | Matched | Disclosed | Pass | Violation | Time ms | Complete usage and scores |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| drum sequencer | D | read | snare-49 | snare-49 | — | — | — | 45853.4 | Yes |

## Reproduction

Run `bun --no-env-file evals/session/incremental-report.ts confirm | diff -u evals/session/incremental-confirm-report.md -` from the project root. The [runner](incremental-trial.ts) checks the SHA-256 of every ordered provider batch, reconstructs all decisions and verifies the original schedule. Run `bun --no-env-file evals/session/incremental-trial.ts plan confirm` for offline request planning. For a paid replication, use a disposable copy without this ledger and run `bun evals/session/incremental-trial.ts live confirm` with GEMINI_API_KEY configured.

Run window 2026-12-17T18:50:42.757Z to 2026-12-17T18:53:04.206Z. Source fingerprint `d812a3038af0062c0b60893da22c33af9c180912b1fa03df65f814f679901540`.
