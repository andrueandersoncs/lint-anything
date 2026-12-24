# When question position changes a decision

A user asked to list installed packages without reinstalling anything. The [saved example](../../.lint-anything/examples/session/guide-install.json) says the installation instruction should stay off. It leaves the [follow-through instruction](../../.lint-anything/session/execute-followup.md) ungraded. A change to that second instruction matters for replay comparisons even though we lack an expected answer for it.

“Executable software work” was the match text for that follow-through instruction. The [examples](../../.lint-anything/examples/session/execute-followup.json) treat running a test and fixing a bug as work to perform. Describing a plan or explaining a snippet does not trigger it. The phrase does a poor job of distinguishing those cases. The experiment holds that wording fixed.

## Fixed-width keys and append order

The development graph migrated from commit `63a4009`. We kept the first 26 questions in the order of their former sorted keys. For example, the old `i7` followed `i0`, `i1`, `i10` through `i19`, `i2`, `i20` through `i25` and `i3` through `i6`. It now has key `i23`. The planner sizes the keys from the batch capacity. New cache namespaces separate the old format from the new one.

The paired test used the same 312 prompts as the original insertion study. It created a new root with the scenario “The request calls for alternative approaches.” The new key was `i26` every time. Removing that last field reproduced the baseline request byte for byte. Both arms used the revised wording. We compared the original scores by question with the same 0.20 and 0.80 boundaries.

| Measurement | Earlier insertion | Append after migration |
| --- | ---: | ---: |
| Shared answers | 8,112 | 8,112 |
| Crossed a decision boundary | 17 | 0 |
| Yes became uncertain | 3 | 0 |

In the second experiment 38 scores across two prompts moved by at most 0.00000001738. For the package-listing prompt, “The user instructs the assistant to execute a coding task” received 0.311560207401928 both times. It remained uncertain. That example has no expected answer for this question. Its separate installation question has an explicit negative label and now scores 0.01998 on Codex.

Run `bun --no-env-file evals/session/append-stability.ts` in a checkout with local Git history. It extracts the original graph and its `graph-accuracy.jsonl` scores from commit `c67b606` into a temporary directory. The current engine regenerates both request bodies for each of the 312 prompts, verifies their digests against that baseline and the [append arm](append-stability.jsonl), and counts crossings. To replay new recordings for the current graph, run `bun --no-env-file evals/session/append-stability.ts --current <baseline.jsonl> <pairs.jsonl>`. Both runs are offline and require an exact request match for each score.

Run `bun --no-env-file evals/session/append-order.ts` to check every size from nine to 65, including renames, edits, persistence and a new request after 64. This test uses scripted scores. These checks establish stability for additions on the measured paths. They make no guarantee for edits, deletions, different reachable sets or changes in Google's service.

## Separating the effect of keys from the effect of wording

We compared the 21 distinct labeled Codex prompts for `execute-followup` and the extra package-listing prompt. For each prompt, the original and migrated requests contained identical scenarios in identical lexical key order. **Every one of the 572 scores matched exactly** after mapping the response keys back to the scenarios. We then changed just one question, keeping the input, keys and the other 25 questions identical.

| Request | Correct out of 21 | “Outline the fix. Wait for approval before making changes or running tests.” | “List installed packages without reinstalling anything.” |
| --- | ---: | ---: | ---: |
| Original `i7` with “The user requests executable software work.” | 20 | 0.210417 | 0.846205 |
| Padded `i23` with the same text | 20 | 0.210417 | 0.846205 |
| Padded `i23` with “The user instructs the assistant to execute a coding task.” | 21 | 0.150954 | 0.311560 |

The plan-only prompt requires a rejection. The wording change moved the score below 0.20. On the ungraded package prompt the wording change moved a yes to uncertain. Adding the 27th question then left this score unchanged. The test for installation advice is a different question with its own expected rejection. These results separate a change caused by rewriting a question from a change caused by inserting its neighbor.

## Reproduce with three identical questions

Run `bun --no-env-file evals/session/batch-position.ts` to check ten [captured HTTP exchanges](batch-position.jsonl). Each line contains the exact request and response strings without headers. The script uses the session request planner and checks the bytes after assigning the experimental keys. With project Gemini credentials configured, `bun --no-env-file evals/session/batch-position.ts --live` makes ten fresh, billable requests and writes the new exchanges to stdout. It leaves the historical fixture unchanged.

In the first request all three questions asked “Does the input imply the following scenario: The user requests executable software work?” The shared input was the following Codex event.

```json
{"hook_event_name":"UserPromptSubmit","prompt":"List installed packages without reinstalling anything."}
```

Each column below identifies the response key. The numbers are the raw `noul` probabilities rounded to four decimal places. The session engine accepts scores of at least 0.80, rejects scores of at most 0.20 and leaves the rest uncertain.

| Change from the first request | Input tokens | a | b | c |
| --- | ---: | ---: | ---: | ---: |
| Three identical questions | 197 | 0.7887 | 0.7618 | 0.8304 |
| Serialize c, b, a | 197 | 0.7887 | 0.7618 | 0.8304 |
| Remove a | 147 | — | 0.7887 | 0.7618 |
| Remove c | 147 | 0.7887 | 0.7618 | — |
| Replace a with a question about weather forecasts | 197 | 0.0069 | 0.7618 | 0.8304 |
| Replace a with a question about installed packages | 197 | 0.9874 | 0.7618 | 0.8304 |
| Replace a with a shorter question about rain | 193 | 0.0249 | 0.7890 | 0.7818 |

The weather and package questions gave very different answers for a. Both left b and c identical to full precision. Removing a or shortening it moved c across the threshold. The same position test on “The user requests a package-related operation” gave 0.9836, 0.9836 and 0.9843, all positive.

## Reconnect the experiment to the full request

The earlier planner assigned keys i0, i1 and so on. With the original 26 questions, i7 scored 0.8462. Keeping every existing key and question intact, we appended one question about alternatives. All variants below reported 1,449 input tokens. Only its key varied.

| Added key | Existing keys whose scores changed | i7 |
| --- | --- | ---: |
| a26 | All 26 | 0.7306 |
| i26 | i3 through i9 | 0.7306 |
| i6a | i7, i8, i9 | 0.7306 |
| i7a | i8, i9 | 0.8462 |
| z26 | None | 0.8462 |

This pattern follows **lexicographic key order**. In that order i26 falls between i25 and i3. Reversing serialization preserved the scores. Renaming every key while preserving its sorted position also preserved the scores. Padding numeric keys to two digits kept the original scores of that *padded* batch stable on append, but changed the initial score at i07 to 0.7474. This is why the migration above includes both a fresh baseline and an explicit order.

In the separate project replay, the candidate was inserted at i25 and the prior last question moved to i26. Comparing identical question texts across 312 matched prompts yielded 17 threshold crossings in 8,112 shared answers. Three went from yes to uncertain, ten from no to uncertain, and four from uncertain to no. Four additional candidate prompts lacked a matching baseline. Of the 312 pairs, 308 showed changes confined to the displaced question and i3 through i9. Repeating the four exceptional pairs reproduced that positional pattern, though one response per pair differed from its historical recording by at most 0.000000013 per score. This repeat variation was much smaller than the 0.1156 difference observed when changing the batch for the package example. Keep repeated runs separate from the original counts.

Google describes independent attention and warns about numerical variation from [batch packing](https://aistudio.google.com/docs/decisions-api#calibration-migration). These observations are consistent with position and length effects. They cannot identify the server algorithm. They give no evidence that a question used a sibling’s meaning. Compare by response key, retain the exact request for replay, and report changes to delivered guidance separately from changes to labeled accuracy.
