# Finding procedural lessons in ordinary requests

On eight fresh synthetic workflows, **11 of 12 distinct practices had a correctly linked example that reached review**, up from 7 of 12. A request about running tests in several time zones never reached review. Its practice had no other source. The agent could miss that lesson entirely.

A separate question asks whether the system can find evidence **given a proposed practice**. With all 12 proposals supplied in advance, the new matcher found 22 of 22 supporting links across all 40 messages. The previous matcher found 7. This includes two obligations in each of five messages. One message reaching review by itself earns no credit for identifying either obligation.

In a [separate blind authoring exercise](procedural-discovery-authored.md) on these same messages, a coding agent proposed practices from the reviewed fields alone. Its proposals recovered 11/12 original practices and 21/22 supporting links. Two additional proposals captured the replacements specified in later policy reversals.

## Fresh comparison

[Inputs and labels](procedural-discovery-holdout.ts) · [Confirmation protocol](procedural-discovery-confirmation.md) · [Recorded scores](procedural-discovery-holdout.json) · 17 December 2026

| Observation | Previous recognizer | Revised history analysis |
| --- | ---: | ---: |
| Relevant fields reaching review | 10/19 | 17/19 |
| Unnecessary reviews | 0/21 | 1/21 |
| Distinct practices with a correct link on a reviewed field | 7/12 | 11/12 |
| Correct support links, all fields | 7/22 | 22/22 |
| Support in ordinary requests | 0/13 | 13/13 |
| Support in corrections | 7/9 | 9/9 |
| Both practices in a two-practice message | 0/5 | 5/5 |
| Support from local examples | 5/19 | 19/19 |
| Support from explicit standing instructions | 2/3 | 3/3 |
| Incorrect support | 0/458 | 0/458 |
| Explicitly identified temporary waivers | 0/3 | 3/3 |
| Explicitly identified contradictions | 1/2 | 2/2 |
| Practices with independent support after contradictions | 0/6 | 6/6 |
| Incorrectly corroborated practices | 0/6 | 0/6 |

The primary difference in support recall was **+68.18 percentage points** with a paired 95% interval of **+55.56 to +80.77**. The [predeclared exploratory criteria](procedural-discovery-protocol.md) passed. The interval resamples whole workflow families, with 5,000 paired draws and only eight independent families. This small synthetic set gives limited evidence about other domains or how often such requests occur.

### Where the stages disagree

- The agent would miss the calendar request about both a fake clock and multiple time zones, and the incident request about chronological order. Later corrections made the clock and chronology practices available for review. Measuring only the matcher against supplied proposals would hide the missing time-zone example.
- A one-off waiver of screenshots reached review. The matcher correctly tagged it as an exception. All 18 product, task, question and quotation controls stayed out of review. Four unrelated pairs drew uncertain scores, one on the package-install correction, one on the review request and two on the findings-panel feature. None counted as support.
- The two package previews came from one session. Two tutorial messages repeated another practice within one session. Neither counted as independent confirmation. Later reversals ruled out fake clocks and severity ordering despite earlier support. A single instruction with standing language still supplies just one source.

## Method and limitations

This exercise covers recognition and evidence counting in [AC 3.1, 3.2 and 5.2](../../docs/design.md#phase-4). An agent independent of the implementation author wrote the synthetic messages, scoped hypotheses and labels before scoring. That agent also revised the matcher after the initial trial. The second cohort used new workflow families and the same label distribution. The fixtures have one author and no independent human adjudication. They contain no personal session material.

The [runner](procedural-discovery.ts) first compares [recognition](../../session/learning.ts) with no subjects against [discovery](../../session/discovery.ts). Separately it supplies the same 12 hypotheses to both production functions for evidence matching. The older matcher can link a single subject or none and cannot represent waivers. The revised matcher considers each practice independently, even for fields missed at review. Only the screened synthetic message, any listed preceding exchange and the appropriate model questions reach Gemini. The runner withholds labels and source identities.

All 480 pairs are assessed directly at the function level. The operator accepts up to eight proposals per call. This diagnostic omits agent authoring, the operator's seed and overlap checks, proposal storage, verification, activation and subsequent live behavior. Corroboration here means support in at least two independent sessions with no contrary policy. The report applies that counting rule to the observed links. No rules were activated or proposed for publication. False activation rates remain unmeasured.

## Development record

The [initial cohort](procedural-discovery-cases.ts) was frozen before the [first run](procedural-discovery-initial.json). The older recognizer found 5/22 positive links. The [first alternative](procedural-discovery-initial.ts) embedded the practices in each question and batched up to eight at once. It found 13/22 but falsely attributed 12 additional links to reference parsing and cold processes, including on unrelated product requirements. It also produced three extra conflict labels and 55 uncertain relations. Its recall difference of +36.36 points had an interval of 0 to +61.54. It failed the declared criteria.

The revision puts one practice alongside the human evidence, keeps it out of the question instructions and asks about support, exceptions and conflict together. A [repeat on the known inputs](procedural-discovery-revision.json) found 22/22 links, no erroneous support and all six corroborated practices. Both versions of the broader review step found 17/19 relevant messages and no extra reviews there. The first cohort became development data. Only the fresh comparison above supplied confirmation.

## Reproduction and cost

The [report](procedural-discovery-report.ts) replays all three ledgers, verifying each ordered request digest, decision count, outcome and complete consumption of the recorded batches. From the project root run the following with Bun and dependencies installed.

```sh
bun --no-env-file evals/session/procedural-discovery-report.ts
```

The live studies ran on Bun 1.4.4, version 0.12.0 in a development workspace following `e0e29f4`. Each ledger records the hash of the corresponding discovery source. The comparison uses Google's Gemini Decision 2 through the production provider adapter, without a fallback. Only the explicit live mode issues requests. For an authorized replication use a disposable copy with the corresponding ledger absent there, configure `GEMINI_API_KEY` and run `bun evals/session/procedural-discovery.ts holdout live`. The initial attempt remains replay-only.

| Run | Requests | Questions | Reported input tokens | Estimated USD | Median / p95 per field | Wall time |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| First alternative | 200 | 1,927 | 202,544 | 0.02025 | 772 / 1,011 ms | 9.66 s |
| Revision, known inputs | 582 | 1,909 | 234,516 | 0.02345 | 1,977 / 2,327 ms | 21.58 s |
| Revision, fresh inputs | 581 | 1,931 | 235,561 | 0.02356 | 2,031 / 2,300 ms | 21.73 s |

All three attempts completed. Each row includes both arms, reusing only byte-identical provider inputs within a field. Per-field times sum recorded batch durations. Four fields can run concurrently. These timings describe this combined measurement, excluding hook startup and agent work. The separate comparisons cost more requests than the initial batching. The [benchmark rate](pricing.md) estimates $0.10 per million reported input tokens. Logical request counts omit internal retries and actual billing is unknown.
