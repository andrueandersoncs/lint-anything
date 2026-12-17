# Incremental matching after revising the module conditions

AC 4.4 · Gemini Decision 2 · Bun 1.4.4 · package 0.12.0 · base 3344cd8

**The live comparison did not clear all predeclared bounds.** Incremental evaluation reduced total assessment time by 45.1% with a paired 95% interval of 38.6% to 51.6%.

This [independent holdout](incremental-holdout.ts) follows the [revised protocol](incremental-revision.md). The [first study](incremental-report.md) remains separate. The new rules ask about the scope of requested module work. Twelve of the 32 applicable tasks use the verb that exposed earlier misses.

The [protocol](incremental-protocol.md) fixes the workload, analysis and limits. Full traversal (D) and incremental traversal (E) ran once each per domain in balanced random order. All 1,000 leaves and every parent use prompt-only match evidence. A prompt is followed by a proposed file read. Both arms always check compatibility and compliance afresh. Timings cover assessment and provider wait, including request planning and measurement overhead. They exclude host startup, file I/O, unrelated learning and coding time.

## Paired decision

| Metric | Observed | Paired 95% interval | Required |
| --- | --- | --- | --- |
| Time reduction | 45.1% | 38.6% to 51.6% | At least 20% |
| Change in p95 across all prefixes (ms) | -329.7 | -506.7 to 73.9 | At most +500 |
| Change in USD per 1,000 events | -1.407126 | -1.455180 to -1.314806 | At most +0.01 |
| Change in recall | 0.0% | 0.0% to 0.0% | No decrease |
| Change in instructions sent | 0 | 0 to 0 | No loss |
| Additional violations | 0 | 0 to 0 | None |
| Additional premature passes | 0 | 0 to 0 | None |

Time reduction uses one minus the ratio of summed elapsed times. Other changes use E minus D. The 10,000 paired bootstrap draws resample whole domains within profile and order. Each draw includes 48 domains and both prefixes. The estimates apply to this balanced mix of synthetic tasks with shared templates. They do not establish a theoretical optimum or predict workloads with changing match inputs.

## Provider usage and outcomes

The [ledger](incremental-holdout-observations.json) contains 20076 questions in 611 logical requests across 380 sequential batches. Gemini reported 4097391 input tokens, an estimated $0.4097391 at the [standard paid rate](pricing.md). Actual billing and retry counts are unknown. No coding model was involved.

| Arm | Questions | Logical requests | Batches | Tokens | USD / 1,000 events | Total seconds | Reused match scores | Guidance characters |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| D | 13330 | 392 | 238 | 2724116 | 2.837621 | 72.431 | 0 | 3910 |
| E | 6746 | 219 | 142 | 1373275 | 1.430495 | 39.733 | 6584 | 3910 |

| Arm | Exact prefixes | Applicable hits / required | Extra | Pruned targets | Instructions sent / required | Premature passes | Violations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| D | 80/96 | 92/128 | 0 | 4 | 46/64 | 0 | 0 |
| E | 80/96 | 92/128 | 0 | 4 | 46/64 | 0 | 0 |

There were 0 prefixes with missing scores or usage and 1 over the 5 s application deadline. Pruned targets count expected leaves never reached by matching. Unlike the [earlier experiment](decision-report.md), this comparison omits the flat arm and cannot isolate causation for a routing miss.

## Latency and sensitivity

| Profile | Pairs | D prompt ms | E prompt ms | D read ms | E read ms | Time reduction |
| --- | --- | --- | --- | --- | --- | --- |
| all | 48 | 570.4 / 1395.7 | 606.4 / 1520.6 | 781.5 / 1741.3 | 25.0 / 479.6 | 45.1% |
| single | 16 | 570.4 / 1028.6 | 606.4 / 931.0 | 810.3 / 1161.2 | 146.6 / 431.3 | 44.8% |
| shared | 16 | 1088.2 / 1749.1 | 1177.4 / 1819.5 | 1150.7 / 5784.3 | 318.9 / 678.5 | 45.5% |
| routine | 16 | 148.2 / 322.6 | 155.8 / 375.3 | 155.2 / 342.9 | 14.8 / 25.0 | 43.9% |
| DE | 24 | 570.4 / 1383.8 | 557.3 / 1815.1 | 810.3 / 1610.2 | 127.8 / 479.6 | 47.6% |
| ED | 24 | 555.1 / 1664.4 | 625.2 / 1334.7 | 687.4 / 1741.3 | 18.2 / 392.1 | 42.3% |

Each latency cell gives median / p95, nearest rank. DE means full traversal ran first. ED means incremental traversal ran first. Profile and order breakdowns are descriptive. The confirmatory comparison uses all pairs, including reads with zero requests.

As a post-hoc sensitivity check, capping each prefix at five seconds gives a reduction of 44.5%. Omitting both sides of each affected pair gives 42.5%. Neither adjustment enters the decision above. The live hooks would time out on any such prefix.

## Exceptions

| Domain | Arm | Event | Expected | Matched | Disclosed | Pass | Violation | Time ms | Complete usage and scores |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| theme park | E | prompt | arcade-45, carousel-83, kiosk-78 | — | — | — | — | 1311.3 | Yes |
| theme park | E | read | arcade-45, carousel-83, kiosk-78 | — | — | — | — | 17.3 | Yes |
| theme park | D | prompt | arcade-45, carousel-83, kiosk-78 | — | — | — | — | 1346.8 | Yes |
| theme park | D | read | arcade-45, carousel-83, kiosk-78 | — | — | — | — | 1839.1 | Yes |
| sticky notes | E | prompt | color-11 | — | — | — | — | 709.4 | Yes |
| sticky notes | E | read | color-11 | — | — | — | — | 15.4 | Yes |
| sticky notes | D | prompt | color-11 | — | — | — | — | 555.1 | Yes |
| sticky notes | D | read | color-11 | — | — | — | — | 826.2 | Yes |
| robot simulator | D | read | base-90, gripper-97, wrist-94 | base-90, gripper-97, wrist-94 | — | — | — | 5784.3 | Yes |
| community garden | E | prompt | plot-22, trellis-24, weeds-3 | — | — | — | — | 857.4 | Yes |
| community garden | E | read | plot-22, trellis-24, weeds-3 | — | — | — | — | 14.7 | Yes |
| community garden | D | prompt | plot-22, trellis-24, weeds-3 | — | — | — | — | 835.4 | Yes |
| community garden | D | read | plot-22, trellis-24, weeds-3 | — | — | — | — | 1137.3 | Yes |
| water utility | E | prompt | tank-44 | — | — | — | — | 931.0 | Yes |
| water utility | E | read | tank-44 | — | — | — | — | 15.1 | Yes |
| water utility | D | prompt | tank-44 | — | — | — | — | 642.8 | Yes |
| water utility | D | read | tank-44 | — | — | — | — | 614.1 | Yes |
| swim meet | D | prompt | backstroke-46, butterfly-5, heat-1 | — | — | — | — | 1288.3 | Yes |
| swim meet | D | read | backstroke-46, butterfly-5, heat-1 | — | — | — | — | 1177.1 | Yes |
| swim meet | E | prompt | backstroke-46, butterfly-5, heat-1 | — | — | — | — | 834.0 | Yes |
| swim meet | E | read | backstroke-46, butterfly-5, heat-1 | — | — | — | — | 15.1 | Yes |
| balloon festival | D | prompt | pilot-8 | — | — | — | — | 601.8 | Yes |
| balloon festival | D | read | pilot-8 | — | — | — | — | 885.8 | Yes |
| balloon festival | E | prompt | pilot-8 | — | — | — | — | 565.2 | Yes |
| balloon festival | E | read | pilot-8 | — | — | — | — | 18.4 | Yes |
| gymnastics meet | E | prompt | floor-1, pommel-1, vault-61 | — | — | — | — | 853.2 | Yes |
| gymnastics meet | E | read | floor-1, pommel-1, vault-61 | — | — | — | — | 14.9 | Yes |
| gymnastics meet | D | prompt | floor-1, pommel-1, vault-61 | — | — | — | — | 939.1 | Yes |
| gymnastics meet | D | read | floor-1, pommel-1, vault-61 | — | — | — | — | 998.1 | Yes |
| factory conveyor | D | prompt | belt-39, idler-26, motor-16 | — | — | — | — | 760.1 | Yes |
| factory conveyor | D | read | belt-39, idler-26, motor-16 | — | — | — | — | 781.5 | Yes |
| factory conveyor | E | prompt | belt-39, idler-26, motor-16 | — | — | — | — | 695.5 | Yes |
| factory conveyor | E | read | belt-39, idler-26, motor-16 | — | — | — | — | 14.8 | Yes |

## Reproduction

Run `bun --no-env-file evals/session/incremental-report.ts holdout | diff -u evals/session/incremental-holdout-report.md -` from the project root. The [runner](incremental-trial.ts) checks the SHA-256 of every ordered provider batch, reconstructs all decisions and verifies the original schedule. Run `bun --no-env-file evals/session/incremental-trial.ts plan holdout` for offline request planning. For a paid replication, use a disposable copy without this ledger and run `bun evals/session/incremental-trial.ts live holdout` with GEMINI_API_KEY configured.

Run window 2026-12-17T18:37:52.113Z to 2026-12-17T18:39:44.399Z. Source fingerprint `38ae800d41d5ad84e27e00bca0dd355bca9b5af176199740e2391ed8da4524e9`.
