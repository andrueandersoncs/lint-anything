# Learning from engineering feedback

December 15, 2026. [Evaluation plan](PLAN.md) · [Original smoke checks](../README.md) · [Frozen predictions](predictions.json)

## Decision

Use the [drafting guidance](../../../skills/lint-anything/references/drafting.md) and [scope paragraph](../../../skills/lint-anything/references/whole-file.md) provisionally for first drafts where a single breach anywhere in a whole file counts. The writer identifies who owns the responsibility, considers indirect ways to break the rule, and describes a similar case that should pass. The paragraph makes it explicit that compliant code in the same file cannot cancel a violation.

Both validation rates improved. **The result fell short of our statistical criterion across rule families.** Retain all verification checks before activation. Both alternative fixed instructions lost recall on development messages. The later [decision model comparison](../comparison/README.md) supersedes the fixed approach.

## First drafts

Gemini 3.5 Flash-Lite wrote draft policies for 50 engineering instructions in 17 rule families. Each version of a rule has its own labels. The inputs include terse instructions, style guides and guidance from public repositories. The grader used real TypeScript, Python and Go files with clear labels from the [existing corpus](../../RESEARCH.md). No generated selector ran. Each arm got identical file batches and verdict cutoffs. We measured the policy's wording separately from choosing a directory, recognizing feedback or optimizing a draft.

One case is one wording paired with one file. Development used 752 cases from 164 files in 75 repositories. Validation used 1,815 cases from 143 other files in 57 other repositories. No development repository or file content crossed into validation. Both splits use the same rule families and the same frozen drafts. Previous research has already used this corpus. This comparison measures transfer to different repositories within a familiar set of topics.

### Development

The primary score averages the percentage of labeled violations caught and the percentage of compliant examples passed. Reviews and inconclusive decisions earn no credit on either side. To qualify, a challenger must increase recall, lose at most two percentage points of allowed passes and beat the baseline score.

| Method | Caught of 356 | Passed of 396 | Mean |
| --- | ---: | ---: | ---: |
| Short instruction | 156 | 319 | 62.19% |
| Describe intent | 151 | 351 | 65.53% |
| Preserve original wording | 157 | 346 | 65.74% |
| Ask writer to check each unit | 210 | 305 | 68.00% |
| Whole-file paragraph | 184 | 321 | 66.37% |
| **Paragraph and intent** | **174** | **340** | **67.37%** |
| Paragraph and original wording | 183 | 327 | 66.99% |

The highest raw score lost 3.54 points on compliant files. Only the best qualifying method, `frame-intent`, advanced to validation. The [plan](PLAN.md) records the development extensions before validation.

### Validation

| Metric | Baseline | Paragraph and intent | Change in points | 95% interval by repo | 95% interval by family |
| --- | ---: | ---: | ---: | ---: | ---: |
| Violations caught | 305/708 (43.08%) | 336/708 (47.46%) | +4.38 | +0.86 to +8.40 | −2.16 to +11.53 |
| Allowed cases passed | 912/1,107 (82.38%) | 930/1,107 (84.01%) | +1.63 | −0.83 to +4.11 | −3.16 to +6.54 |
| **Mean** | **62.73%** | **65.73%** | **+3.00** | **+0.65 to +5.42** | **−0.49 to +7.01** |

Each arm produced 221 reviews and zero missing verdicts. The change is a net difference. For example, test-name rules caught 12 additional violations while rules separating decisions from effects caught 10 fewer.

[Paired bootstrap intervals](compare.ts) resample the same groups in both arms 5,000 times. One analysis groups all files and wordings from the same upstream repository. The other keeps every wording and file for a rule family together. These are separate sensitivity checks. Neither captures every dependency, changes in model behavior or uncertainty in the corpus labels. The lower bound must exceed zero in both analyses for a clear improvement on the primary score. With 17 families, the result remains uncertain across topics. A stronger follow-up needs new independent rule families, new projects and a fresh validation set. Replaying these same files cannot supply that evidence.

## Detection

See the [paired Decision Model comparison](../comparison/README.md) for the same 400 messages with the restored selective hook. The table below compares fixed instructions only.

[Feedback fixtures](feedback.ts) pair real code and guidelines with synthetic messages. Each instruction has four conditions. A standing instruction and a temporary request share code. A dispute and an information request share a warning and the same compliant file. Validation changes the surrounding language and uses separate repositories. These deliberately difficult, evenly mixed conditions do not estimate how often ordinary conversations produce unnecessary proposals.

| Split and instruction | Precision | Recall | Exact action | Inactive suggestions |
| --- | ---: | ---: | ---: | ---: |
| Development, existing | 100/147 | 100/100 | 131/200 | 6 |
| Development, scope first | 10/10 | 10/100 | 106/200 | 3 |
| Development, explicit boundary | 55/67 | 55/100 | 136/200 | 5 |
| Validation, original fixed hook | 92/153 | 92/100 | 115/200 | 4 |

Create and refine count as positive. Exact action also distinguishes creating a competing rule from refining the disputed one, and distinguishes skip from an inactive candidate. Of 50 disputes, 31 led to refinement, 12 to creation and seven to skipping. Of 50 standing instructions, 49 led to creation. The 61 unnecessary proposals came from 46 of 50 temporary requests and 15 of 50 questions. Four more questions produced inactive suggestions.

Family-clustered 95% intervals were 57.4–62.9% for precision, 87.8–96.1% for recall and 54.4–60.9% for exact action. The shared templates limit generalization. All 200 fixed classification requests matched the previous hook's request hashes. Identical requests reuse one response, so this checks unchanged inputs and supplies a single set of predictions. The drafting guide enters only after the action is chosen.

## Reproduce

From the repository root after `bun install --frozen-lockfile`, replay the saved probabilities and actions offline.

```sh
bun evals/validate.ts --require-splits
bun evals/learning/drafts/replay.ts
```

The replay verifies hashes of the ordered cases, labels, file contents, instructions and feedback fixtures. It recomputes development selection, the validation comparison and detection metrics without credentials. The frozen scores belong to the December run. Changing the packaged instructions requires new generations to measure their effect.

A live comparison sends public corpus code and synthetic messages to Gemini and Clef. Use `GEMINI_API_KEY` and the project's normal Workers AI credentials. Check the available budget first. The uncached comparison used 200 Gemini draft requests, 800 distinct Gemini classification requests and 2,274 Clef requests totaling about 15.8 million Clef input tokens. This excludes the smaller smoke checks. The framed methods reuse existing drafts.

```sh
bun run build
bun evals/learning/drafts/develop.ts
bun evals/learning/drafts/feedback.ts dev
bun evals/learning/drafts/validate.ts
bun evals/learning/drafts/feedback.ts test
bun evals/learning/drafts/feedback-report.ts
```

Inspect `evals/results/learning/drafts/` for individual probabilities, drafts, classification requests by hash, selection and validation reports. This historical evaluation uses the frozen fixed hook in `evals/learning/fixed.ts`. The feedback report fails if that baseline misses more opportunities, makes more unnecessary proposals, suggests more inactive candidates or matches fewer exact actions than the baseline. Exact requests use the response cache under `evals/.cache/`. A local lock binds validation to the selected development snapshot. A cold run can produce different model output even at temperature zero. Use new validation data for future tuning decisions.
