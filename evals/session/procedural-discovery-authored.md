# Proposing practices from reviewed messages alone

**A blind coding agent identified 11 of 12 original practices.** Its proposals recovered 21 of 22 labeled support links, including 12/13 in ordinary requests and 9/9 in corrections. This follow-up uses the same synthetic cohort as the [fixed-catalog comparison](procedural-discovery.md). The author was new to the examples. The cohort had already been scored.

## What the agent could see

The agent received only the original row numbers, text and optional preceding exchanges of the 18 fields selected by the broader review step. The labels, remaining fields, implementation, earlier scores and proposed practices were withheld. The author returned [13 proposals with numbered seeds](procedural-discovery-authored.json). The fixture author [mapped the proposals](procedural-discovery-authored-plan.ts) before scoring these new pairings. Eleven matched existing labeled practices. Two expressed replacements requested in later reversals.

The [runner](procedural-discovery.ts) replays the first gate and checks the exact exposed rows and cited seed numbers. It then uses the production [evidence matcher](../../session/discovery.ts) on each of the 13 actual proposals against **all 40 fields**, including the 22 the author never saw. Gemini receives the proposed practice and the relevant exchange without the mapping, seed number or labels. This isolates one authoring attempt and the subsequent evidence search. It bypasses the operator's eight-proposal limit, duplicate checks, manual review, verification and activation.

## What ordinary requests added

Eight original proposals cited requests and three cited corrections. Those counts describe where the author took the examples. Several practices had both kinds of evidence.

| Evidence available among reviewed fields | Distinct original practices |
| --- | --- |
| Requests alone | Before and after layout screenshots, preview package contents |
| Corrections alone | Fake clock for tests, chronological incident summaries |
| Both | Phone viewport, clean installation, CPU profile, hottest function, severity ordering, tutorial commands, earliest failed CI job |
| Neither | Multiple time zones for date tests |

Only two practices would have been wholly absent from a careful reading of the reviewed corrections alone. Against the earlier recognizer's seven correctly linked practices, the blind proposals also recovered the CPU trace and the hottest function. Those two were present together in a correction that the previous matcher missed. The four additional practices relative to that recognizer therefore include two that were already recoverable from a correction.

The missed calendar request contained two requirements. A later correction supplied the fake-clock practice. Once that practice was proposed, the evidence search recovered the original request as support too. No reviewed message taught the multi-zone requirement, so the author could not propose it. The two-stage result recovered both practices on 4/5 dual messages, 18/19 local links and all three links from explicitly standing instructions. Each of the 13 proposals received support from its cited seed.

## Policy reversals and limits

The user in the synthetic calendar example later required the machine clock. In the reviewing example the user switched from global severity order to grouping findings by file path. Both messages count as contradictions of the original practices and as support for their proposed replacements. These are **two policy changes on existing subjects**. They add no credit to the original 11/12 or 21/22 scores.

The matcher identified all three waivers and both original contradictions. No other pair received incorrect positive support across 520 comparisons. Six practices had evidence from two independent sessions without a conflict. The model also flagged two earlier calendar fields as conflicts against the later system-clock proposal. It abstained on the file-path practice in two earlier review messages and on severity for a product feature. Those reverse comparisons were outside the original conflict labels. The direction of a policy change requires chronological review. A positive score on a replacement does not establish authority to activate it.

The [observations](procedural-discovery-authored-scores.json) include all decision scores. This single follow-up cannot estimate author variability or independent generalization. The complete run used 539 logical Gemini Decision 2 requests, 1,579 questions and 206,560 reported input tokens, about $0.02066 at the [benchmark rate](pricing.md). Median and p95 accumulated decision time per field were 1,857 and 2,317 ms. Wall time was 20.34 s with up to four fields in flight. These totals exclude the earlier review stage, coding agent, any internal provider retries and actual billing. No user history or external coding service was used for scoring.

## Reproduction

From the project root, reconstruct all ordered request digests and decisions and regenerate counts offline with the [report](procedural-discovery-authored-report.ts).

```sh
bun --no-env-file evals/session/procedural-discovery-authored-report.ts
```

The run on 17 December 2026 used Bun 1.4.4 and development version 0.12.0 following `e0e29f4`. For an authorized live replication on the same proposals, use a disposable copy with only the authored scores ledger absent. Keep the original holdout ledger to verify which rows were shown. Configure `GEMINI_API_KEY` and run `bun evals/session/procedural-discovery.ts authored live`. The authoring step itself is recorded as the supplied proposals. Replay requires no coding agent.
