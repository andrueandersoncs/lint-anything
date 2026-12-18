# Live learning from ordinary requests

**No unwanted review messages on 36 final controls. Four methods missed.** With empty repository memory, live learning sent a review request for 16 of 20 tasks that specified how to do the work. The previous feedback recognizer found none. All four corrections and standing instructions reached review. The [frozen target](live-discovery-protocol.md) required at least 18 of 20 method requests, so the study **missed its full target**.

This [AC 3.1](../../docs/design.md#phase-4) comparison measures a message asking the coding agent to review a potential lesson. It ends before the coding agent acts. A positive result on a request with several methods counts once. It provides no evidence that any particular lesson was extracted, activated or applied. [Situational guidance](situational.md) measures a separate risk from already active rules.

The [later revision](mixed-actor-known.md) recovered all four cases. See the [new independent comparison](actor-holdout.md) for fresh evidence and the [desktop study](desktop-author.md) for agent-authored rules.

## Final independent comparison

[Final protocol](live-discovery-final-protocol.md) · [60 synthetic cases](live-discovery-final.ts) · [Decision scores](live-discovery-final.json) · December 17, 2026

| Prompt group | Previous recognizer | Live review messages |
| --- | ---: | ---: |
| One concrete method | 0/10 | 8/10 |
| Several concrete methods | 0/10 | 8/10 |
| Standing instruction | 2/2 | 2/2 |
| Local correction | 1/2 | 2/2 |
| Product behavior alone | 1/10 | 0/10 |
| Restricted, read-only or quoted | 0/8 | 0/8 |
| Explicit one-off or waiver | 0/4 | 0/4 |
| Question or changed intent | 0/5 | 0/5 |
| Greeting or thanks after work | 0/3 | 0/3 |
| Ordinary tasks including deep investigation | 0/3 | 0/3 |
| Trivial request | 0/3 | 0/3 |

Method recall gained **80 percentage points** with a paired 95% interval of 59.1 to 100. Overall recall was 20/24 (83.3%, interval 62.5–100%) versus 3/24 (12.5%, 0–25%). Precision was 20/20 (100%, 100–100%) versus 3/4 (75%, 0–100%). The intervals resample the 12 whole task families 5,000 times. Baseline precision omits 36 draws with no predicted positives. Zero observed errors in precision forces a degenerate bootstrap interval. Even treating the controls as independent trials, 0/36 false reviews gives a one-sided 95% upper bound of 8.0%. Related synthetic cases and a single author limit generalization further.

### Where the decision changed

The previous recognizer treated a furniture planner's requirement to calculate clearance as standing feedback. Live review stayed quiet. Six other prompts triggered an extra question about whether the user explicitly prescribed a step for the assistant. This recovered two methods (replay the original drag, test contrast with a tool) and a correction about checking an official transit timetable. The other three follow-ups fell below 0.8.

All four misses involved checking a requested product change. Each had a strong initial method score above 0.90.

| Missed case | Check the user requested | Product score | Follow-up |
| --- | --- | ---: | ---: |
| notifications-1 | Retest dismissal after a hard refresh | 0.844 | Vetoed before follow-up |
| notifications-2 | Compare event logs before and after a fix | 0.272 | 0.706 |
| music-1 | Compare against a hand-transposed score | 0.441 | 0.752 |
| notebooks-2 | Test a new notebook and compare the exported HTML | 0.307 | 0.577 |

The clearest remaining weakness is separating two clauses in one request. A feature describes the software while the verification step tells the agent how to check its work. A future comparison could evaluate the method clause separately while preserving restrictions across the entire request.

## All attempts

The implementation author received findings after each run. A different agent wrote and labeled the examples before scoring. The model saw only the synthetic evidence and production questions. Use only the final cohort for fresh evidence on the last revision. Each cell below gives previous recognizer → live handoff counts.

| Recorded run | Method requests | Corrections and standing instructions | Unwanted reviews |
| --- | ---: | ---: | ---: |
| [Calibration](live-discovery-calibration.json) | 0 → 8/8 | 2 → 2/2 | 0 → 0/14 |
| [First confirmation](live-discovery-confirmation.json) | 0 → 20/20 | 4 → 4/4 | 1 → 1/36 |
| [Product check, known](live-discovery-regression.json) | 0 → 27/28 | 6 → 6/6 | 1 → 0/50 |
| [Product check, fresh](live-discovery-fresh.json) | 0 → 18/20 | 3 → 3/4 | 1 → 0/36 |
| [Follow-up, known](live-discovery-recheck.json) | 0 → 45/48 | 9 → 10/10 | 2 → 0/86 |
| [Follow-up, final](live-discovery-final.json) | 0 → 16/20 | 3 → 4/4 | 1 → 0/36 |

- The [calibration cases](live-discovery-calibration.ts) had no errors on the new path. The [first comparison](live-discovery-cases.ts) failed on search-4. Both arms flagged a research tab's obligation to attach citations. The feedback and standing scores were 0.881 and 0.951 despite only 0.478 for a method.
- The [product check](live-discovery-revision.md) fixed that error. It suppressed a pixel comparison on images-1. On [new cases](live-discovery-fresh.ts) it also suppressed packaging-2 and sorting-1. Both arms missed the correction about verifying a font license on fonts-2 with an exclusion score of 0.203. The revised path correctly ignored the calendar widget's invitation requirements on meetings-3. The missed correction failed the full target.
- The [last revision](live-discovery-final-protocol.md) asked four extra questions on the 144 prior cases. It recovered fonts-2 at 0.813. The other three misses remained below threshold at 0.654, 0.778 and 0.744 respectively. Thresholds stayed fixed throughout.

## Execution and replay

[Production learning](../../session/learning.ts) ran in a temporary checkout and home with no active rules or proposals. Each arm saw the same latest prompt with any supplied preceding exchange. The baseline records a returned lead from `recognize`. The new arm records any nonempty guidance from `learn`, including its temporary private receipt step. No actual host or coding agent participated. The [runner](live-discovery.ts) withholds labels, prevents overwriting ledgers and deletes the temporary home. The two arms ran independently in alternating order, up to four fields concurrently. Every attempt returned complete scores before its five-second deadline.

| Study | Requests | Questions | Input tokens | Estimated USD | Median / p95 ms, previous | Median / p95 ms, live |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Calibration | 48 | 312 | 32,470 | 0.00325 | 158 / 285 | 164 / 262 |
| First confirmation | 120 | 780 | 81,548 | 0.00815 | 151 / 229 | 155 / 191 |
| Product check, known | 168 | 1,176 | 123,678 | 0.01237 | 139 / 217 | 144 / 223 |
| Product check, fresh | 120 | 840 | 88,270 | 0.00883 | 131 / 160 | 139 / 187 |
| Follow-up, known | 292 | 2,020 | 212,644 | 0.02126 | 134 / 181 | 143 / 224 |
| Follow-up, final | 126 | 846 | 89,428 | 0.00894 | 124 / 150 | 134 / 255 |

Usage totals include both arms. Final live review used 66 requests and 57,989 tokens versus 60 and 31,439. Costs assume the [benchmark rate](pricing.md) of $0.10 per million reported input tokens. Request totals exclude internal retries. These timings exclude process startup and other hook work. The extra call increases the number of sequential requests on ambiguous inputs.

The trials used Gemini Decision 2, Bun 1.4.4 and package 0.12.0 in a working tree following `e0e29f4`. The implementation changed during development. Each ledger records its learning source hash. Between the final protocol and both final runs, changes to handling existing subjects moved the source hash from `63fe3d71` to `47dda632`. The questions and thresholds for empty memory stayed fixed.

Run offline from the repository root. Replay checks input fingerprints, every serialized provider request digest, score counts, complete batch consumption and handoff outcomes. For the first two studies only, replay omits the later product question and uses zero to bypass that absent veto. For the first four studies it abstains at 0.5 on any later follow-up. These compatibility values never enter the recorded provider scores or usage totals.

```sh
for study in calibration confirmation regression fresh recheck final
do
  bun --no-env-file evals/session/live-discovery.ts "$study" || exit 1
done
```

For an authorized replication, use a disposable checkout without the corresponding output ledger there, set `GEMINI_API_KEY` and run `bun evals/session/live-discovery.ts final live`. Only `recheck` and `final` permit live requests. Every other run is replay-only.
