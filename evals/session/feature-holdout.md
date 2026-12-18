# Checks embedded in feature requests

**The revised handoff caught 23 of 32 methods, up from 12. Both versions stayed quiet on all 60 controls.** The revision recovered 13 requests and lost two. It fell short of the [frozen target](feature-holdout-protocol.md) of at least 29 methods, no lost positives and all four feedback cases. Both versions missed one correction.

This [AC 3.1](../../docs/design.md#phase-4) comparison measures how often a request prompts the coding agent to review a possible lesson. A message containing several methods counts once. The study ends before extraction, verification or application. It measures neither the number of lessons a request yields nor the reminders an agent receives later.

The [next revision](mixed-actor-known.md) used these examples for development and recovered both losses. Its [independent comparison](actor-holdout.md) uses separate task families.

## Independent comparison

An agent separate from the implementation author wrote and labeled [96 synthetic session prefixes](feature-holdout.ts) across 16 task families before scoring. Every method request had a matched control assigning similar behavior to the product. For example, one user asks the developer to compare a star plot with a printed chart. The control asks the atlas to grade student plots against a reference chart. The revised handoff distinguished these two. Ordinary work, prior context and restrictions supplied additional controls.

| Review requested | Previous live handoff | Revised handoff |
| --- | ---: | ---: |
| One method in a product change | 1/16 | 10/16 |
| Several methods in a product change | 11/16 | 13/16 |
| Standing instruction | 2/2 | 2/2 |
| Local correction | 1/2 | 1/2 |
| Product behavior alone | 0/32 | 0/32 |
| One-off or waiver | 0/5 | 0/5 |
| Restricted or quoted | 0/6 | 0/6 |
| Discussion, uncertainty or changed intent | 0/5 | 0/5 |
| Greeting or acknowledgment | 0/4 | 0/4 |
| Ordinary task | 0/4 | 0/4 |
| Simple edit | 0/4 | 0/4 |

Method recall rose from 37.5% to 71.9%, a gain of **34.4 percentage points** with a paired 95% interval of 15.6 to 56.3 points. This clears the five-point minimum. Across all 36 positives, recall rose from 15/36 (41.7%, interval 30.6–52.8%) to 26/36 (72.2%, 56.4–86.5%). Precision was 15/15 and 26/26. Every one of the 5,000 paired draws of whole task families gave 100% precision for both arms. Even assuming independent controls, 0/60 gives a one-sided 95% upper bound of 4.9% for the false review rate. Related examples and a single author limit generalization.

## Failures and recoveries

The two regressions were requests to test rounding and benchmark a simulation. Both cleared the prior actor threshold and the revised developer threshold. The second revised question still assigned more than 0.2 to the product doing the work alone. This blocked both messages and a third that both versions missed.

| Case | Requested check | Prior actor | Revised developer | Revised product alone |
| --- | --- | ---: | ---: | ---: |
| rowing-2 | Check halfway rounding and report inputs with results | 0.857 | 0.913 | 0.323 |
| lifts-2 | Fix the random seed and show before and after wait times | 0.845 | 0.955 | 0.270 |
| constellations-2 | Try both hemispheres and report coordinates | 0.279 | 0.908 | 0.494 |

Six more methods never reached the additional questions. Each fell below the initial 0.8 method threshold in both arms.

| Case | Requested check | Revised initial method score |
| --- | --- | ---: |
| comics-1 | Try landscape mode on a tablet | 0.340 |
| rowing-1 | Use identical finish times | 0.518 |
| ceramics-1 | Sign out and in again | 0.563 |
| citations-1 | Check the publisher's style guide | 0.714 |
| coffee-1 | Try a touch screen order | 0.741 |
| coastlines-1 | Use a coastline crossing the date line twice | 0.766 |

Both arms also missed lifts-5, a correction about comparing versions with different random seeds. The revised scores were 0.538 for feedback, 0.502 for correction and 0.616 for method.

The revised version recovered citations-2, constellations-1, lifts-1, palette-1, recipes-1, rehearsal-1, seeds-1, seeds-2, telegraph-1, telegraph-2, tickets-1, tickets-2 and wildlife-1. On lifts-1 the previous product score stopped the handoff outright. The other 12 had a low prior actor score. Six product controls reached the additional questions in the revision. All six stayed silent.

## Cost and replay

The [runner](live-discovery.ts) used independent Gemini Decision 2 requests, alternating arm order, empty memory and a temporary home. The [comparison protocol](mixed-protocol.md) describes the baseline adapter, implementation hashes and separation from [development results](mixed-known.md). All 192 attempts completed within five seconds each, with 194,165 reported input tokens combined. The [ledger](feature-holdout.json) records every batch, score and timing.

| Measure | Previous | Revised |
| --- | ---: | ---: |
| Logical requests | 121 | 123 |
| Questions | 889 | 918 |
| Input tokens | 95,558 | 98,607 |
| Estimated USD per 1,000 prompts | 0.09954 | 0.10272 |
| Median / p95 milliseconds | 145 / 293 | 140 / 306 |

The paired p95 increase was 13 ms (95% interval −19 to 36). The estimated increase per 1,000 prompts was $0.00318 ($0.00240 to $0.00396) at the [assumed rate](pricing.md). Both upper bounds met the respective 500 ms and $0.01 limits. These measurements exclude retries from logical request counts, process startup from latency and all other hook work.

The run used Bun 1.4.4 and package 0.12.0 on a working tree following `e0e29f4`, December 17, 2026. The original runner SHA-256 was `52741ba474c5263281513f5d0f38c8f31594a4171236cf84ae4c650362b6dd1d`. The ledger SHA-256 is `6bb2782ceaeccac13e39e729903a753462771e2d948dd629ef95c5351048f5d5`.

From the repository root, [offline replay](feature-holdout-report.ts) checks the study fingerprint, request digests, complete batches and handoff decisions before computing paired intervals and applying the frozen target.

```sh
bun --no-env-file evals/session/feature-holdout-report.ts
```
