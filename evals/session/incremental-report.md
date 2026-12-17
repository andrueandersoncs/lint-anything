# Incremental matching on 48 fresh domain pairs

AC 4.4 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0 · base 3344cd8

**The live comparison did not clear all predeclared bounds.** Incremental evaluation reduced total assessment time by 56.8% with a paired 95% interval of 39.2% to 71.9%.

The [protocol](incremental-protocol.md) fixes the workload, analysis and limits. Full traversal (D) and incremental traversal (E) ran once each per domain in balanced random order. All 1,000 leaves and every parent use prompt-only match evidence. A prompt is followed by a proposed file read. Both arms always check compatibility and compliance afresh. Timings cover assessment and provider wait, including request planning and measurement overhead. They exclude host startup, file I/O, unrelated learning and coding time.

## Paired decision

| Metric | Observed | Paired 95% interval | Required |
| --- | --- | --- | --- |
| Time reduction | 56.8% | 39.2% to 71.9% | At least 20% |
| Change in p95 across all prefixes (ms) | -174.0 | -645.4 to -53.3 | At most +500 |
| Change in USD per 1,000 events | -1.816933 | -2.093250 to -1.586850 | At most +0.01 |
| Change in recall | 0.0% | 0.0% to 0.0% | No decrease |
| Change in instructions sent | 0 | 0 to 0 | No loss |
| Additional violations | 0 | 0 to 0 | None |
| Additional premature passes | 0 | 0 to 0 | None |

Time reduction uses one minus the ratio of summed elapsed times. Other changes use E minus D. The 10,000 paired bootstrap draws resample whole domains within profile and order. Each draw includes 48 domains and both prefixes. The estimates apply to this balanced mix of synthetic tasks with shared templates. They do not establish a theoretical optimum or predict workloads with changing match inputs.

## Provider usage and outcomes

The [ledger](incremental-observations.json) contains 29168 questions in 793 logical requests across 406 sequential batches. Gemini reported 5290062 input tokens, an estimated $0.5290062 at the [standard paid rate](pricing.md). Actual billing and retry counts are unknown. No coding model was involved.

| Arm | Questions | Logical requests | Batches | Tokens | USD / 1,000 events | Total seconds | Reused match scores | Guidance characters |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D | 19376 | 509 | 251 | 3517159 | 3.663707 | 82.363 | 0 | 4883 |
| E | 9792 | 284 | 155 | 1772903 | 1.846774 | 35.556 | 9584 | 4883 |

| Arm | Exact prefixes | Applicable hits / required | Extra | Pruned targets | Instructions sent / required | Premature passes | Violations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D | 90/96 | 118/128 | 0 | 0 | 59/64 | 0 | 0 |
| E | 90/96 | 118/128 | 0 | 0 | 59/64 | 0 | 0 |

There were 0 prefixes with missing scores or usage and 1 over the 5 s application deadline. Pruned targets count expected leaves never reached by matching. Unlike the [earlier experiment](decision-report.md), this comparison omits the flat arm and cannot isolate causation for a routing miss.

## Latency and sensitivity

| Profile | Pairs | D prompt ms | E prompt ms | D read ms | E read ms | Time reduction |
| --- | --- | --- | --- | --- | --- | --- |
| all | 48 | 626.3 / 1089.9 | 642.1 / 1132.8 | 681.4 / 1275.6 | 132.2 / 309.8 | 56.8% |
| single | 16 | 626.3 / 715.4 | 642.1 / 921.0 | 681.4 / 1050.1 | 133.0 / 165.7 | 41.4% |
| shared | 16 | 951.2 / 23268.3 | 955.7 / 1410.8 | 1147.7 / 1715.3 | 262.4 / 360.4 | 63.9% |
| routine | 16 | 135.3 / 189.1 | 136.0 / 293.5 | 138.3 / 177.1 | 14.0 / 23.1 | 41.2% |
| DE | 24 | 562.3 / 1089.9 | 586.7 / 1069.9 | 646.4 / 1226.6 | 131.9 / 328.6 | 42.7% |
| ED | 24 | 657.6 / 1034.1 | 707.0 / 1132.8 | 719.3 / 1275.6 | 132.2 / 286.0 | 64.9% |

Each latency cell gives median / p95, nearest rank. DE means full traversal ran first. ED means incremental traversal ran first. Profile and order breakdowns are descriptive. The confirmatory comparison uses all pairs, including reads with zero requests.

As a post-hoc sensitivity check, capping each prefix at five seconds gives a reduction of 44.5%. Omitting both sides of each affected pair gives 41.0%. Neither adjustment enters the decision above. The live hooks would time out on any such prefix.

## Exceptions

| Domain | Arm | Event | Expected | Matched | Disclosed | Pass | Violation | Time ms | Complete usage and scores |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| ice rink | E | prompt | resurfacer-62 | — | — | — | — | 817.0 | Yes |
| ice rink | E | read | resurfacer-62 | — | — | — | — | 14.7 | Yes |
| ice rink | D | prompt | resurfacer-62 | — | — | — | — | 715.4 | Yes |
| ice rink | D | read | resurfacer-62 | — | — | — | — | 681.4 | Yes |
| bird survey | D | prompt | flock-91, nest-67, species-93 | — | — | — | — | 923.0 | Yes |
| bird survey | D | read | flock-91, nest-67, species-93 | — | — | — | — | 1098.2 | Yes |
| bird survey | E | prompt | flock-91, nest-67, species-93 | — | — | — | — | 880.5 | Yes |
| bird survey | E | read | flock-91, nest-67, species-93 | — | — | — | — | 17.6 | Yes |
| chess engine | D | prompt | knight-96 | — | — | — | — | 562.2 | Yes |
| chess engine | D | read | knight-96 | — | — | — | — | 466.0 | Yes |
| chess engine | E | prompt | knight-96 | — | — | — | — | 569.0 | Yes |
| chess engine | E | read | knight-96 | — | — | — | — | 15.4 | Yes |
| crossword editor | D | prompt | clue-93, letter-58, symmetry-28 | clue-93, letter-58, symmetry-28 | clue-93, letter-58, symmetry-28 | — | — | 23268.3 | Yes |

## Reproduction

Run `bun --no-env-file evals/session/incremental-report.ts | diff -u evals/session/incremental-report.md -` from the project root. The [runner](incremental-trial.ts) checks the SHA-256 of every ordered provider batch, reconstructs all decisions and verifies the original schedule. Run `bun --no-env-file evals/session/incremental-trial.ts plan` for offline request planning. For a paid replication, use a disposable copy without this ledger and run `bun evals/session/incremental-trial.ts live` with GEMINI_API_KEY configured.

Run window 2026-12-17T18:31:42.349Z to 2026-12-17T18:33:40.383Z. Source fingerprint `fb62c12731031c1d0ba4a508a73727df3ac5c6bf905de917494a585d684633c9`.
