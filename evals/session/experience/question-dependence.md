# Does the rule name change Gemini's answer?

**Yes.** A descriptive name inside a question can change the answer even if that question is the only one in the request. The wording around the condition can independently change it too. The evidence identifies a problem with the inputs we send. It cannot identify how Google implements its model.

## One request, two incompatible kinds of help

> Our evaluation found three regressions on held out data. What do the results mean for release?

The user asks how to interpret results. They have not assigned unfinished implementation work. In the development graph the first decision below opens a path to advice about the limits of the measurements. The second opens a different path to guidance to complete pending work. Each path has an independent expected outcome.

| Text in the question | Expected | Original batch with prefix | Same batch without prefixes | Alone with prefix | Alone without prefix |
| --- | --- | ---: | ---: | ---: | ---: |
| `Guard [evaluation-findings] Does event 1 meet this condition? The user asks to assess trial data.` | Yes | .8920 | .3866 | .9031 | .3656 |
| `Match [finish-deferred] Does this condition apply now? The user asks to finish the remaining work.` | No | .0206 | .8423 | .0211 | .8576 |

At .80 and above, a condition holds. At .20 and below, it does not. In between, a child with no other confirmed path has to wait. A .3656 on the first question blocks the helpful instruction. A .8576 on the second delivers unrelated guidance. Two distinct errors arise on the same input.

The two older batches contain 8 and 17 questions. The current graph's second batch also contains `guide-build` and scores .0166 and .8437. That difference is why the [delivery report](question-label-failures.md) and the isolation experiment show slightly different numbers.

## What the controls eliminate

1. The [isolation experiment](question-isolation.ts) calls Google's Decisions API directly. On the four full batches all 50 scores agreed exactly with the project adapter and the historical measurements. The test compares each named answer, including every neighbor.
2. In a one-question request we used both the original API keys (`i1`, `i9`) and the first key (`i0`). Each gave identical scores. Reversing the full JSON property order while preserving keys also preserved every answer. Renaming the full set of keys to `item100`, `item101` and so on moved the focal scores by less than .002. Moving each focal question to the first position gave its one-question score in these samples. A large label effect can happen without siblings, cache reuse or a response mapping error.
3. With the second question alone, we kept the complete original evidence, question and both descriptions of the answers. We changed only the prefix.

| Prefix before “Does this condition apply now?” | Score for finishing work | Outcome |
| --- | ---: | --- |
| `Match [finish-deferred]` | .0211 | No |
| `Match [evaluation-findings]` | .9192 | Yes |
| `Match` | .0370 | No |
| `Check` | .0285 | No |
| `A` | .6236 | Uncertain |
| None | .8576 | Yes |

The wrong label describes the evidence well, even though the rest of that question is about an entirely different task. Merely saying that the model needs a meaningful name would miss the effect of the word “Match” alone. Adding a fixed word everywhere is also unsupported. For the first question `Guard` alone scores .4279 and still blocks the useful branch.

4. Replacing the entire evidence envelope with the literal human message left scores of .6458 and .6196 on the first question and .0504 and .7448 on the second. The envelope contributes to the result. Removing it also removes the distinction between quoted material and an actual instruction, so this was an isolation control only.

These were 70 raw requests plus four project comparisons with synthetic inputs. The [Google Decisions documentation](https://aistudio.google.com/docs/decisions-api#calibration-migration) describes independent questions with possible numerical differences from batch packing. Results above come from the measurements. They establish sensitivity to prompt content and framing, without identifying a particular internal mechanism.

## How often does this happen?

We joined the verified and label-free recordings on **the complete serialized request after deleting only the leading Match or Guard labels**. This preserves the model, evidence, order, question keys, wording and criteria. We compared 1,884 pairs containing 10,660 questions. Another 83 baseline batches had no exact counterpart, for example when a changed answer sent traversal down a different path. Those batches enter only the end-to-end test.

| Change | Count |
| --- | ---: |
| Same decision | 9,868 |
| Yes or no became uncertain | 563 |
| Uncertain became yes or no | 201 |
| No became yes | 26 |
| Yes became no | 2 |

The 792 changes span 67 nodes. Only 28 crossed both thresholds. **22 of those 28 were the same condition about finishing work.** For example, “Use SQLite to store the dashboard reports” moved from .012 to .909. This is a new task. It supplies no evidence that the user is resuming something previously deferred. Its name supplied the word “deferred” that the question itself lacked. The prefix swap shows that the label can affect the answer. It does not establish which individual word explains every reversal.

All 22 prompts triggered the cleanup instruction under the stripped format. Only three had an expectation about that instruction. We read the other 19 prompts and added [negative cases](../../../.lint-anything/examples/session/finish-cleanup.json) because each assigns a new task, states a practice or asks for information without asking to finish pending work or remove obsolete code. These are regression cases discovered from disagreement. They are not a blinded generalization test.

## End-to-end consequences

The expanded suite has 620 examples, 1,122 expectations and 547 distinct event histories. Repeated prefixes reduce to 945 distinct history/instruction pairs. Each history can carry several expectations. These figures include the new labels on already recorded inputs.

| Encoding | Required guidance delivered | Unwanted deliveries on 507 exclusions | Histories with a failure | Requests |
| --- | ---: | ---: | ---: | ---: |
| Deployed | 197/197 | 0 | 0 | 2,282 |
| Drop Match and Guard prefixes | 165/197 | 22 | 108 | 2,287 |
| Ask only the local fact | 178/197 | 0 | 66 | 1,580 |

The last trial used one `match` field for the 27 simple semantic guards, removed the two prefixes, and submitted the statement itself without the generic question or rubric for match requests. It kept the guard rubric for structured checks and kept the verdict checks. This trial changes several things at once. It measures the viability of the complete replacement. On the release prompt it correctly rejected finishing work (.0208) but scored assessment .7158. Six of the 19 new negatives also stayed uncertain. No incorrect delivery is possible on a closed path, but an unknown answer still fails a required negative.

The earlier 94 and 60 failing histories came from the original 1,103 expectations. Some newly labeled histories already had another failure. Adding 19 labels raised those counts by 14 and six, respectively. We kept thresholds and all existing labels. The deployed graph also made 194 deliveries without an expectation, so the measured zero only describes labeled exclusions.

New authoring, conversion and repair use one local semantic `match`. Already verified questions retain their encoding when unchanged. The optimizer can no longer resubmit a failed question as `when.match`. Neither experimental format passed, so the deployed adapter still sends the prefixes.

## Reproduction

Run from the project root. The first three checks use repository recordings. The last two also use the historical label-free branch. Add `--detail` to either graph trial to print each failed example, what should have happened, what happened, whether guidance was sent and every parent’s score or reason for skipping a check. Pass `--strict` to a counterfactual run to require zero failures. Reproduction of a failed trial is never permission to deploy it.

```sh
bun --no-env-file evals/session/experience/question-isolation.ts
bun --no-env-file evals/session/experience/graph-batches.ts
bun --no-env-file evals/session/experience/graph-batches.ts --facts
recording=$(mktemp)
git show 9b9ea55:evals/session/experience/graph-batches.json > "$recording"
bun --no-env-file evals/session/experience/graph-batches.ts --pairs "$recording" --detail
bun --no-env-file evals/session/experience/graph-batches.ts --stripped "$recording"
rm "$recording"
```

The [fresh controls](question-controls.ts) predefine 12 new messages covering assessment alone, completion alone, both and neither. Each tests two conditions under seven encodings. The provider reached its daily request limit during this trial. No partial result is used. Running the script offline checks the design. Passing `--live` to either question script sends synthetic requests to Google and incurs usage. The fresh controls save progress by request digest. Fresh generalization and a replacement that passes the full graph remain open.
