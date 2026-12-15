# Candidate rule promotion

Can repeated feedback justify a new rule when the repository has no written convention? We exercised the bundled helpers with Clef on Workers AI in 104 development cases and 416 validation cases. Each case started in a separate temporary directory with a scripted candidate rule, corrections and a draft. The outcome was whether an active Markdown rule and its examples actually appeared and the candidate record became `promoted`.

## Validation results

| Requirement | Correct decisions | Correct activations | Incorrect activations | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: |
| Written guide required, reconstructed | 318/416 (76.4%) | 30/128 | 0/288 | 100% | 23.4% |
| Written guide optional | 403/416 (96.9%) | 115/128 | 0/288 | 100% | 89.8% |
| Optional, cases without a guide only | 341/352 (96.9%) | 85/96 | 0/256 | 100% | 88.5% |

With the old requirement, every case without a guide would stop before verification. The baseline reuses the observed outcomes for the unchanged guided path and counts every other case as inactive. This isolates the effect of the requirement. The proportion of undocumented rules in the sample was chosen for this experiment.

The estimated gain was 20.4 percentage points of accuracy (95% interval 18.8 to 21.9). The corresponding 95% intervals were 94.7% to 98.8% for accuracy and 82.8% to 96.1% for recall. We resampled whole convention families with replacement 10,000 times, pairing the two approaches. The 32 validation families share scenario templates. These intervals describe variation across those families and cannot predict performance on new kinds of feedback. Zero incorrect activations in this sample does not establish perfect precision.

| Expected to activate | Activated |
| --- | ---: |
| Unwritten convention with matching wording | 30/32 |
| Same intent phrased differently | 32/32 |
| Scope supplied by feedback and omitted from the initial principle | 23/32 |
| Convention with a supporting guide | 30/32 |

**Where it failed.** The scope check rejected seven valid drafts whose initial principle left out the scope. They covered user lookup, flags, paging, haptics, fixtures, colors and units. Six more drafts failed example replay. For file sizes and payload encoding, the model flagged a valid fix in each of three variants. All 13 remained inactive.

**What stayed inactive.** Each of nine negative scenarios had 32 cases. They included a preference limited to two sites, a reversed rule, a wider scope, an extra obligation, temporary feedback, a contradictory guide, a recorded conflict, repeated support from one session and a selector missing an example. The last three include deterministic safeguards. The result measures the entire review decision, not just the model’s judgment.

## Method and limits

[Fixtures](cases.ts) use eight development and 32 separate validation conventions with short synthetic TypeScript examples. Two sessions supply mistake/fix pairs, except when testing repeated feedback within one session. A third pair is reserved for final review. The [runner](run.ts) executes the candidate writer, review helper, shell selector and model requests and checks the saved files. It retries timeouts up to twice and aborts on unresolved infrastructure errors. Two cases in the final validation run needed one retry each. Model verdicts were never retried to improve a score. The templates deliberately include similar positive and negative drafts. Expected labels and scenario names stay out of the model inputs.

During development the first scope check accepted seven of eight drafts that ignored an explicit local exception. Giving the recorded feedback priority over the inferred principle and asking separately about lost exceptions rejected all eight. The final development result was 99/104. The validation set included alternate phrasings for local limits, broader scope and extra obligations. A reserved JavaScript identifier in one synthetic example was corrected before rerunning the suite. No decision prompt or threshold was tuned on validation results.

This evaluates promotion given the recorded feedback and draft. It does not measure whether a coding agent noticed the feedback, associated it with the right candidate rule, drafted an effective selector or cited the right guide. The model sees the draft body for scope review. On the unguided path, it must score a match at least 0.65 and each concern below 0.5. The concerns are overreach, temporary intent and lost exceptions. Selector reach and verdicts are checked on the examples, so unintended coverage elsewhere can still escape detection.

## Reproduce

From the repository root, run `bun evals/learning/promotion/report.ts` to summarize the [recorded outcomes](measurements.json) offline. The report verifies the fixture hashes. To collect new measurements with configured model credentials, run the following commands. Live results and per-case logs go under `evals/results/learning/promotion/`. The checked-in snapshot stays unchanged.

```sh
bun run build
bun evals/learning/promotion/run.ts dev
bun evals/learning/promotion/run.ts validation
bun evals/learning/promotion/report.ts live
```
