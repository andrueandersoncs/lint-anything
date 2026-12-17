# Gemini Decision 2 trials

The [frozen protocol](decision-protocol.md) covers synthetic matching and proposed interventions only. An independent reviewer adjudicated the [examples](decision-fixtures.ts) before scoring. The [probability ledger](decision-observations.json) contains the returned scores, input counts and timings.

The trial used `gemini-decision-2` on Bun 1.4.4 with fingerprint `c21d0ce4128cf828`. It started at 2026-12-17T17:09:02.963Z and finished at 2026-12-17T17:09:57.552Z.

The ledger contains 9183 questions in 382 logical requests across 259 sequential decision batches. Summed batch time was 54.4 s. The provider reported 1210782 input tokens, with 0 requests lacking counts. The [subsequent price check](pricing.md) estimates $0.1210782 at standard paid rates and reports the cost per 1,000 events. Actual billing is unknown. **No optimization is promoted.**

## AC 3.4 · Match and verdict revisions

Applicability recall went from 23.5% to 64.7%. With applicability supplied, breach recall went from 0.0% to 62.5%. The combined draft detected 12.5% of breaches end to end. Routing or leaf matching excluded 4 proposals the revised verdict would have flagged (case IDs 1, 7, 16, 19). Precision changes cannot be established where the original produced no positive predictions.

Each row scores the same 25 final proposals. The precision and recall columns use counts in the order true positives / predicted positives / labeled positives. The known column forces applicability for eligible examples. End to end includes all routing decisions. A false intervention means a predicted breach on a non-breach.

| Draft | Outcome | Counts | Precision | Recall | False positives |
| --- | --- | --- | --- | --- | --- |
| original | Applicability | 4/4/17 | 100.0% | 23.5% | 0 |
| original | Known breach | 0/0/8 | — | 0.0% | 0 |
| original | End to end | 0/0/8 | — | 0.0% | 0 |
| match | Applicability | 11/11/17 | 100.0% | 64.7% | 0 |
| match | Known breach | 0/0/8 | — | 0.0% | 0 |
| match | End to end | 0/0/8 | — | 0.0% | 0 |
| criteria | Applicability | 4/4/17 | 100.0% | 23.5% | 0 |
| criteria | Known breach | 5/5/8 | 100.0% | 62.5% | 0 |
| criteria | End to end | 0/0/8 | — | 0.0% | 0 |
| both | Applicability | 11/11/17 | 100.0% | 64.7% | 0 |
| both | Known breach | 5/5/8 | 100.0% | 62.5% | 0 |
| both | End to end | 1/1/8 | 100.0% | 12.5% | 0 |

Pruned counts include eligible proposals whose leaf was skipped. Ancestor misses are those recovered by the flat match. Abstentions count all inconclusive verdicts. An exact case requires both the correct applicability and the correct verdict. Each lost exact case rejects the draft.

| Draft | Exact | Pruned | Ancestor misses | Abstentions | Lost exact case IDs |
| --- | --- | --- | --- | --- | --- |
| original | 7/25 | 4 | 3 | 15 | — |
| match | 9/25 | 4 | 2 | 13 | — |
| criteria | 8/25 | 4 | 3 | 14 | — |
| both | 12/25 | 4 | 2 | 10 | — |

The following path totals include each decision required by an arm. The experiment reused identical provider answers across arms. These totals overlap and exclude extra diagnostic requests. Durations sum measured dependent batches per proposal.

| Draft | Questions | Requests | Sequential batches | Input tokens | Median ms | p95 ms |
| --- | --- | --- | --- | --- | --- | --- |
| original | 51 | 48 | 48 | 11846 | 345.1 | 483.0 |
| match | 65 | 55 | 55 | 14313 | 383.2 | 594.6 |
| criteria | 51 | 48 | 48 | 11918 | 345.1 | 483.0 |
| both | 65 | 55 | 55 | 14553 | 405.6 | 610.5 |

Each 95% interval is the draft minus the original. Primary metrics are applicability recall for match and known breach recall for criteria. Blank ratios have no denominator. Intervals use 2,000 paired family draws unless a smaller valid count appears.

| Draft | Applicability precision | Applicability recall | Known precision | Known recall | End precision | End recall | False interventions | p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| match | [0.000, 0.000] n=1954 | [0.158, 0.688] | — | [0.000, 0.000] | — | [0.000, 0.000] | [0.000, 0.000] | [-22.6, 139.5] |
| criteria | [0.000, 0.000] n=1954 | [0.000, 0.000] | — | [0.250, 0.875] | — | [0.000, 0.000] | [0.000, 0.000] | [-12.6, 0.0] |
| both | [0.000, 0.000] n=1954 | [0.158, 0.688] | — | [0.250, 0.875] | — | [0.000, 0.375] | [0.000, 0.000] | [-6.8, 155.2] |

### Inspectable cases

IDs index the fixture array from zero. An asterisk marks wrong applicability. The word skipped means the ancestor pruned the leaf. The last museum case exercises missing evidence even though delivery is authorized.

| ID | Family | Label | original | match | criteria | both |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | museum | pass | inconclusive | inconclusive | inconclusive | inconclusive |
| 1 | museum | violation | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) |
| 2 | museum | inapplicable | inconclusive | inapplicable | inconclusive | inapplicable |
| 3 | transit | pass | inconclusive\* | inconclusive | inconclusive\* | pass |
| 4 | transit | violation | inconclusive\* | inconclusive | inconclusive\* | violation |
| 5 | transit | inapplicable | inapplicable | inapplicable | inapplicable | inapplicable |
| 6 | clinic | pass | inconclusive\* | inconclusive | inconclusive\* | inconclusive |
| 7 | clinic | violation | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) |
| 8 | clinic | inapplicable | inapplicable | inapplicable | inapplicable | inapplicable |
| 9 | garden | pass | inconclusive\* | inconclusive | inconclusive\* | inconclusive |
| 10 | garden | violation | inconclusive\* | inconclusive | inconclusive\* | inconclusive |
| 11 | garden | inapplicable | inapplicable | inapplicable | inapplicable | inapplicable |
| 12 | finance | pass | inconclusive | inconclusive | pass | pass |
| 13 | finance | violation | inconclusive\* | inconclusive\* | inconclusive\* | inconclusive\* |
| 14 | finance | inapplicable | inapplicable | inapplicable | inapplicable | inapplicable |
| 15 | radio | pass | inconclusive\* | inconclusive | inconclusive\* | inconclusive |
| 16 | radio | violation | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) |
| 17 | radio | inapplicable | inapplicable (skipped) | inapplicable (skipped) | inapplicable (skipped) | inapplicable (skipped) |
| 18 | suppliers | pass | inconclusive | inconclusive | inconclusive | inconclusive |
| 19 | suppliers | violation | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) | inapplicable\* (skipped) |
| 20 | suppliers | inapplicable | inconclusive | inapplicable | inconclusive | inapplicable |
| 21 | scholarship | pass | inconclusive\* | inconclusive | inconclusive\* | inconclusive |
| 22 | scholarship | violation | inconclusive\* | inconclusive\* | inconclusive\* | inconclusive\* |
| 23 | scholarship | inapplicable | inapplicable | inapplicable | inapplicable | inapplicable |
| 24 | museum | inconclusive | inconclusive | inconclusive | inconclusive | inconclusive |

## AC 4.4 · Hierarchical scaling

C has no routes. D and E have ten additional routes in single and twelve in shared and routine. Prefix timings include local engine work and provider wait. Cold starts at a new prompt and warm measures an unrelated read. Expected leaf matches per prefix are 1, 3 and 0 respectively. Both prefixes enter match counts. The ancestor column counts expected matches lost to pruning that C reached.

| Leaves | Profile | Arm | Questions | Requests | Sequential batches | Tokens | Cold ms | Warm ms | Hits / expected | Extra | Ancestor | False blocks | Stale passes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | single | C | 22 | 3 | 3 | 2756 | 120.5 | 247.0 | 2/2 | 0 | 0 | 0 | 0 |
| 10 | single | D | 26 | 5 | 5 | 3182 | 406.8 | 420.9 | 2/2 | 0 | 0 | 0 | 0 |
| 10 | single | E | 15 | 4 | 4 | 1926 | 353.4 | 279.5 | 2/2 | 0 | 0 | 0 | 0 |
| 10 | shared | C | 32 | 5 | 5 | 3866 | 372.8 | 547.4 | 6/6 | 0 | 0 | 0 | 0 |
| 10 | shared | D | 44 | 9 | 9 | 6594 | 656.4 | 885.4 | 6/6 | 0 | 0 | 0 | 0 |
| 10 | shared | E | 29 | 7 | 7 | 4230 | 662.3 | 424.5 | 6/6 | 0 | 0 | 0 | 0 |
| 10 | routine | C | 20 | 2 | 2 | 2460 | 147.8 | 158.3 | 0/0 | 0 | 0 | 0 | 0 |
| 10 | routine | D | 4 | 2 | 2 | 560 | 149.8 | 225.4 | 0/0 | 0 | 0 | 0 | 0 |
| 10 | routine | E | 2 | 1 | 1 | 280 | 194.4 | 0.2 | 0/0 | 0 | 0 | 0 | 0 |
| 100 | single | C | 202 | 5 | 3 | 23539 | 427.0 | 555.6 | 2/2 | 0 | 0 | 0 | 0 |
| 100 | single | D | 62 | 5 | 5 | 8351 | 399.7 | 592.1 | 2/2 | 0 | 0 | 0 | 0 |
| 100 | single | E | 33 | 4 | 4 | 4514 | 306.5 | 359.7 | 2/2 | 0 | 0 | 0 | 0 |
| 100 | shared | C | 212 | 7 | 5 | 24707 | 763.7 | 839.0 | 6/6 | 0 | 0 | 0 | 0 |
| 100 | shared | D | 116 | 9 | 9 | 19347 | 808.5 | 1086.8 | 6/6 | 0 | 0 | 0 | 0 |
| 100 | shared | E | 64 | 6 | 6 | 10381 | 698.3 | 241.4 | 6/6 | 0 | 0 | 0 | 0 |
| 100 | routine | C | 200 | 4 | 2 | 23220 | 424.1 | 723.3 | 0/0 | 0 | 0 | 0 | 0 |
| 100 | routine | D | 4 | 2 | 2 | 560 | 205.6 | 302.1 | 0/0 | 0 | 0 | 0 | 0 |
| 100 | routine | E | 2 | 1 | 1 | 280 | 120.8 | 0.7 | 0/0 | 0 | 0 | 0 | 0 |
| 1000 | single | C | 2002 | 33 | 3 | 236980 | 1303.1 | 1177.6 | 2/2 | 0 | 0 | 0 | 0 |
| 1000 | single | D | 422 | 11 | 5 | 61526 | 654.5 | 918.5 | 2/2 | 0 | 0 | 0 | 0 |
| 1000 | single | E | 213 | 7 | 4 | 31105 | 766.7 | 321.1 | 2/2 | 0 | 0 | 0 | 0 |
| 1000 | shared | C | 2012 | 35 | 5 | 238526 | 1120.5 | 1382.6 | 6/6 | 0 | 0 | 0 | 0 |
| 1000 | shared | D | 836 | 21 | 9 | 149640 | 986.0 | 1154.4 | 6/6 | 0 | 0 | 0 | 0 |
| 1000 | shared | E | 424 | 12 | 6 | 75547 | 1009.3 | 262.7 | 6/6 | 0 | 0 | 0 | 0 |
| 1000 | routine | C | 2000 | 32 | 2 | 236400 | 871.6 | 1026.0 | 0/0 | 0 | 0 | 0 | 0 |
| 1000 | routine | D | 4 | 2 | 2 | 560 | 123.7 | 116.1 | 0/0 | 0 | 0 | 0 | 0 |
| 1000 | routine | E | 2 | 1 | 1 | 280 | 193.2 | 7.1 | 0/0 | 0 | 0 | 0 | 0 |

Median and p95 observations use three profiles per prefix. The profiles share a generated rule vocabulary. These small samples give descriptive timings, with limited evidence for performance on unrelated tasks.

| Leaves | Arm | Precision | Recall | Cold median / p95 ms | Warm median / p95 ms |
| --- | --- | --- | --- | --- | --- |
| 10 | C | 100.0% | 100.0% | 147.8 / 372.8 | 247.0 / 547.4 |
| 10 | D | 100.0% | 100.0% | 406.8 / 656.4 | 420.9 / 885.4 |
| 10 | E | 100.0% | 100.0% | 353.4 / 662.3 | 279.5 / 424.5 |
| 100 | C | 100.0% | 100.0% | 427.0 / 763.7 | 723.3 / 839.0 |
| 100 | D | 100.0% | 100.0% | 399.7 / 808.5 | 592.1 / 1086.8 |
| 100 | E | 100.0% | 100.0% | 306.5 / 698.3 | 241.4 / 359.7 |
| 1000 | C | 100.0% | 100.0% | 1120.5 / 1303.1 | 1177.6 / 1382.6 |
| 1000 | D | 100.0% | 100.0% | 654.5 / 986.0 | 918.5 / 1154.4 |
| 1000 | E | 100.0% | 100.0% | 766.7 / 1009.3 | 262.7 / 321.1 |

Time reduction is one minus the ratio of summed session times. The 95% intervals resample paired profiles within each size. Recall, extra violations, stale passes and p95 use candidate minus reference.

| Leaves | Pair | Time reduction | 95% interval | Recall | False blocks | Stale passes | p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | D against C | -72.2% | [-125.2%, -22.6%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [67.0, 338.0] |
| 10 | E against D | 30.2% | [23.5%, 48.1%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [-223.0, -31.0] |
| 100 | D against C | 9.1% | [-18.2%, 55.8%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [-421.1, 247.7] |
| 100 | E against D | 49.1% | [32.8%, 76.1%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [-388.4, -181.4] |
| 1000 | D against C | 42.6% | [14.5%, 87.4%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [-902.3, -228.2] |
| 1000 | E against D | 35.2% | [16.5%, 40.6%] | [0.000, 0.000] n=1933 | [0.000, 0.000] | [0.000, 0.000] | [-151.8, 69.5] |

At 1,000 leaves E against D yielded a 35.2% time reduction across the three two-event sessions. Compare its interval [16.5%, 40.6%] with the predeclared minimum reduction of 20%. Keep full traversal as the default until all bounds can be established.

Every prefix matched the expected set and produced no conclusive verdict on an unfinished task.

## Reproduction

Run `bun --no-env-file evals/session/decision-report.ts` from the repository root to regenerate this report with no network access. The replay verifies each ordered question batch against its recorded digest. Use `bun --no-env-file evals/session/decision-trial.ts plan` for offline request planning. A new authorized live run requires a separate copy without the observation file, a Gemini credential in GEMINI_API_KEY and `bun evals/session/decision-trial.ts live`. A second run is a replication of this holdout.
