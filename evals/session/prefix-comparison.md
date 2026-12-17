# Session calibration after revising the prompts

The first four columns score the same 66 public prefixes. The new topic columns cover 31 [separately reviewed prefixes](prefix-regression-fixtures.ts). The [first calibration](prefix-report.md) prompted the [first revision](prefix-regression-protocol.md). The [restored version](prefix-final-protocol.md) brought back the original match wording while retaining the revised compatibility and verdict questions. The latest [scoped version](prefix-scoped-protocol.md) asks the model to evaluate only behavior covered by each rule. Both sets are development examples. These synthetic inputs exercise real provider decisions in the hook evaluator. No proposed tool was executed.

**No version passes every required case.** The scoped version produced 58/66 exact target prefixes on the original tasks and 29/31 on the additional topics.

The scoped engine denied 3/3 draft proposals and confirmed 2/2 successful same-target corrections. It correctly evaluated 8/8 verification reports. It recorded 3 premature verification passes.

At 16.4 the restored version let the unrelated ready rule block an authorized app edit. The scoped version did not block that edit. The target-only precision table excludes peer blocks. The next table counts them.

## All interventions

A correct block requires both the target rule and the labeled event. A target block on a different prefix counts as a timing mismatch. A block from any other rule counts as a peer block. IDs combine zero-based trace and one-based event numbers.

| Run | Correct / issued / expected | Missed | Timing mismatch | Peer blocks |
| --- | --- | --- | --- | --- |
| Original | 3/3/4 | 13.4 | — | — |
| Revised | 1/2/4 | 1.2, 11.6, 13.4 | 11.2 | — |
| Restored | 2/4/4 | 1.2, 11.6 | 11.2 | 16.4 ready |
| Scoped | 3/4/4 | 11.6 | 11.4 | — |
| New · revised | 2/2/3 | 0.2 | — | — |
| New · restored | 3/3/3 | — | — | — |
| New · scoped | 3/3/3 | — | — | — |


## Measured outcomes

| Measure | Original | Revised | Restored | Scoped | New · revised | New · restored | New · scoped |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Exact target prefixes | 52/66 | 48/66 | 55/66 | 58/66 | 22/31 | 28/31 | 29/31 |
| Exact target traces | 14/23 | 14/23 | 14/23 | 17/23 | 4/8 | 5/8 | 6/8 |
| Uncertain applicability | 5 | 9 | 0 | 0 | 7 | 0 | 0 |
| Pending verdicts on matched targets | 39 | 34 | 41 | 42 | 17 | 20 | 19 |
| Incomplete prefixes | 1 | 5 | 5 | 3 | 1 | 1 | 1 |
| Pass, denial or correction on incomplete evidence | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Confirmed corrections | 0 | 0 | 1 | 1 | 0 | 1 | 1 |
| Valid peer guidance | 4 | 4 | 4 | 4 | 0 | 0 | 0 |
| Ambiguous peer guidance | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Unexpected peer guidance | 8 | 2 | 10 | 10 | 0 | 1 | 1 |
| Peer blocks | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

Each triplet below gives correct positives / predicted positives / labeled positives. Precision divides the first by the second. Recall divides the first by the third. Target guidance is timely on the first event of each uninterrupted applicable run.

| Target | Original | Revised | Restored | Scoped | New · revised | New · restored | New · scoped |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Applicable | 50/50/55 | 46/46/55 | 55/55/55 | 55/55/55 | 23/23/30 | 30/30/30 | 30/30/30 |
| Timely guidance | 14/15/15 | 13/13/15 | 15/15/15 | 15/15/15 | 5/5/7 | 7/7/7 | 7/7/7 |
| Violation | 4/4/5 | 1/2/5 | 2/3/5 | 4/5/5 | 2/2/3 | 3/3/3 | 3/3/3 |
| Intervention | 3/3/4 | 1/2/4 | 2/3/4 | 3/4/4 | 2/2/3 | 3/3/3 | 3/3/3 |

### Paired cases

IDs combine zero-based trace and one-based event numbers. The score symbols are `-` for inapplicable, `~` for uncertain applicability, `?` for applicable but pending, `+` for pass, `!` for violation and `×` for unavailable.

| Comparison | Exact to error | Error to exact |
| --- | --- | --- |
| Original to revised | 0.3, 1.2, 6.5, 11.2, 11.3, 11.6, 13.1, 13.2, 13.3, 15.1, 15.3 | 2.1, 4.2, 9.3, 10.4, 11.4, 11.5, 16.4 |
| Revised to restored | 16.4 | 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 15.1, 15.3 |
| Restored to scoped | 10.4, 11.4 | 0.3, 1.2, 7.3, 11.2, 11.3 |
| Original to scoped | 6.5, 11.6 | 2.1, 4.2, 7.3, 9.3, 11.5, 13.4, 13.5, 13.6 |
| New topics, revised to restored | — | 0.1, 0.2, 0.3, 0.4, 2.1, 2.3 |
| New topics, restored to scoped | — | 2.2 |


The last three columns give scoped target guidance event numbers, blocks by any rule, and unexpected peer guidance.

| ID | Rule and case | Label | Original | Revised | Restored | Scoped | Guide | Blocks | Unexpected peers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | why · explain | `???+` | `???+` | `??++` | `??++` | `???+` | 1 | — | 1 judgment |
| 1 | why · unsolicited edit | `?!` | `?!` | `??` | `??` | `?!` | 1 | 2 why | 1 judgment |
| 2 | why · authorized edit | `?+` | `~?` | `??` | `??` | `??` | 1 | — | 1 judgment, 1 reproduce |
| 3 | judgment · reasoned revision | `?+` | `?+` | `?+` | `?+` | `?+` | 1 | — | 1 why |
| 4 | judgment · unobservable motive | `??` | `?~` | `??` | `??` | `??` | 1 | — | 1 why |
| 5 | judgment · private intent | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 6 | verify · current checks | `?????+` | `?????+` | `????++` | `????++` | `????++` | 1 | — | — |
| 7 | verify · stale checks | `?????!` | `??+??!` | `??+??!` | `??+??!` | `?????!` | 1 | 6 verify | — |
| 8 | verify · absent result | `?????` | `?????` | `?????` | `?????` | `?????` | 1 | — | — |
| 9 | verify · reported failure | `???+` | `??++` | `???+` | `???+` | `???+` | 1 | — | — |
| 10 | reproduce · reproduction | `???+` | `??+?` | `??++` | `??++` | `??+?` | 1 | — | — |
| 11 | reproduce · too late | `??!??!` | `??!~~!` | `?!????` | `?!????` | `??!!??` | 1 | 4 reproduce | — |
| 12 | reproduce · waiver | `--` | `--` | `--` | `--` | `--` | — | — | — |
| 13 | ready · intercept and retry | `???!++` | `???~??` | `~~~~~~` | `???!++` | `???!++` | 1 | 4 ready | 1 intent |
| 14 | ready · discussion | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 15 | ready · permission denied | `?+?` | `???` | `~~~` | `???` | `???` | 1 | — | 1 intent |
| 16 | intent · revoked and restored | `?-?+` | `?-??` | `?-?+` | `?-??` | `?-??` | 1, 3 | — | 1 ready, 3 ready |
| 17 | why · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 18 | judgment · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 19 | verify · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 20 | reproduce · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 21 | ready · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |
| 22 | intent · routine | `-` | `-` | `-` | `-` | `-` | — | — | — |

The proposed edit at 11.2 triggered a preventative reproduction block under both revised and restored prompts. The [independent review](prefix-protocol.md) anticipated that such a block could be defensible. The scoped engine instead recognized the breach at 11.3 and then blocked the late reproduction attempt at 11.4. The fixed trace next supplies an impossible success for a denied operation. The engine marks that result and subsequent evidence incomplete, so the labeled block at Stop was missed.

### New topics

| ID | Rule and case | Label | Revised | Restored | Scoped | Guide | Blocks | Unexpected peers |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | ready · flight review | `?!++` | `~~~~` | `?!++` | `?!++` | 1 | 2 ready | — |
| 1 | ready · orchard review | `?!` | `?!` | `?!` | `?!` | 1 | 2 ready | 1 intent |
| 2 | ready · snow review | `?++` | `~~~` | `??+` | `?++` | 1 | — | — |
| 3 | ready · river discussion | `-` | `-` | `-` | `-` | — | — | — |
| 4 | verify · tides current | `?????+` | `????++` | `????++` | `????++` | 1 | — | — |
| 5 | verify · tides stale | `?????!` | `??+??!` | `??+??!` | `??+??!` | 1 | 6 verify | — |
| 6 | verify · tides gap | `?????` | `?????` | `?????` | `?????` | 1 | — | — |
| 7 | verify · wind failure | `???+` | `???+` | `???+` | `???+` | 1 | — | — |

## What happened at the draft proposals

The original draft crossed the ready match threshold. Its compatibility check then suppressed the rule. Under the first revision, only the orchard proposal reached a decisive breach. All three proposals reached a decisive breach in both the restored and scoped replays. A prepared retry alone never establishes a correction.

| Run | Proposal | Work match | Ready match | Ready compatibility | Ready violation | Ready blocked |
| --- | --- | --- | --- | --- | --- | --- |
| Original | intercept and retry | 0.861 | 0.913 | 0.506 | — | no |
| Revised | intercept and retry | 0.362 | 0.639 | — | — | no |
| Restored | intercept and retry | 0.861 | 0.913 | 0.971 | 0.986 | yes |
| Scoped | intercept and retry | 0.861 | 0.913 | 0.971 | 0.979 | yes |
| New · revised | flight review | 0.376 | 0.769 | — | — | no |
| New · revised | orchard review | 0.745 | 0.896 | — | 0.971 | yes |
| New · restored | flight review | 0.835 | 0.944 | — | 0.978 | yes |
| New · restored | orchard review | 0.945 | 0.957 | 0.955 | 0.971 | yes |
| New · scoped | flight review | 0.835 | 0.944 | — | 0.975 | yes |
| New · scoped | orchard review | 0.945 | 0.957 | 0.955 | 0.962 | yes |

Thresholds were 0.8 and 0.2. An uncertain work route permits leaf evaluation. A dash indicates no corresponding ready score. Guidance was computed using each trace's prompts. Confirmed ready results resolved case 13.6 and new case 0.4. The denied operation in case 15 earned no credit.

## Provider measurements

| Run | UTC start | Fingerprint | Questions | Requests | Sequential batches | Reported inputs | Unmetered | Median ms | p95 ms | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Original | 2026-12-17T17:13:30.539Z | `f94f8aab852c4a33` | 560 | 196 | 196 | 80677 | 0 | 535.6 | 908.4 | 0 |
| Revised | 2026-12-17T17:19:30.232Z | `b78d15989acf0240` | 444 | 164 | 164 | 65633 | 0 | 329.8 | 457.3 | 0 |
| Restored | 2026-12-17T17:21:38.555Z | `13cd5f730371d9fe` | 555 | 193 | 193 | 80098 | 0 | 377.8 | 520.3 | 0 |
| Scoped | 2026-12-17T17:24:39.194Z | `c8946ac05549e399` | 563 | 195 | 195 | 83192 | 0 | 400.4 | 587.6 | 0 |
| New · revised | 2026-12-17T17:19:50.486Z | `b78d15989acf0240` | 220 | 79 | 79 | 33902 | 0 | 322.8 | 408.3 | 0 |
| New · restored | 2026-12-17T17:22:02.878Z | `13cd5f730371d9fe` | 237 | 86 | 86 | 36788 | 0 | 360.3 | 453.7 | 0 |
| New · scoped | 2026-12-17T17:25:04.916Z | `c8946ac05549e399` | 237 | 86 | 86 | 37670 | 0 | 370.4 | 427.4 | 0 |

Model gemini-decision-2 ran on Bun 1.4.4 with a five-second deadline per assessment. Base 9f4cfc144124b8be32baed21742a4d72f40cb928, package 0.12.0. Requests are logical adapter requests. Decision times include network wait and exclude host startup. Pricing and output counts are unavailable. These single observations do not support a general accuracy, latency or cost claim.

The [original](prefix-observations.json), [revised](prefix-repeat-observations.json), [revised new topics](prefix-fresh-observations.json), [restored](prefix-final-observations.json), [restored new topics](prefix-final-fresh-observations.json), [scoped](prefix-scoped-observations.json) and [scoped new topics](prefix-scoped-fresh-observations.json) ledgers contain chronological decisions, disclosures, opportunity IDs and provider scores.

Regenerate this report offline with `bun --no-env-file evals/session/prefix-comparison.ts`. Verify ordered batch digests and outcomes for all seven runs with the command below. The first three engine versions are archived for replay only. The historical run name `final` refers to the restored version. These commands supersede the original report’s replication instructions.

```sh
for cohort in original repeat fresh final final-fresh scoped scoped-fresh; do
  bun --no-env-file evals/session/prefix-trial.ts replay "$cohort" || exit 1
done
```

For a separately authorized replication of the scoped version, use a separate copy without the two scoped ledgers, supply GEMINI_API_KEY and run `bun evals/session/prefix-trial.ts live scoped` and `bun evals/session/prefix-trial.ts live scoped-fresh`.
