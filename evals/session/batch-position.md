# When question position changes a decision

A user asked to list installed packages without reinstalling anything. The [saved example](../../.lint-anything/examples/session/guide-install.json) says the installation instruction should stay off. It leaves the [follow-through instruction](../../.lint-anything/session/execute-followup.md) ungraded. A change to that second instruction matters for replay comparisons even though we lack an expected answer for it.

“Executable software work” was the match text for that follow-through instruction. The [examples](../../.lint-anything/examples/session/execute-followup.json) treat running a test and fixing a bug as work to perform. Describing a plan or explaining a snippet does not trigger it. The phrase does a poor job of distinguishing those cases. The experiment holds that wording fixed.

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

The [planner](../../src/decision-model.ts) assigns keys i0, i1 and so on. With the original 26 questions, i7 scored 0.8462. Keeping every existing key and question intact, we appended one question about alternatives. All variants below reported 1,449 input tokens. Only its key varied.

| Added key | Existing keys whose scores changed | i7 |
| --- | --- | ---: |
| a26 | All 26 | 0.7306 |
| i26 | i3 through i9 | 0.7306 |
| i6a | i7, i8, i9 | 0.7306 |
| i7a | i8, i9 | 0.8462 |
| z26 | None | 0.8462 |

This pattern follows **lexicographic key order**. In that order i26 falls between i25 and i3. Reversing serialization preserved the scores. Renaming every key while preserving its sorted position also preserved the scores. Padding numeric keys to two digits kept the original scores of that *padded* batch stable on append, but changed the initial score at i07 to 0.7474. Padding would require a new baseline and would still allow insertions in the middle.

In the separate project replay, the candidate was inserted at i25 and the prior last question moved to i26. Comparing identical question texts across 312 matched prompts yielded 17 threshold crossings in 8,112 shared answers. Three went from yes to uncertain, ten from no to uncertain, and four from uncertain to no. Four additional candidate prompts lacked a matching baseline. Of the 312 pairs, 308 showed changes confined to the displaced question and i3 through i9. Repeating the four exceptional pairs reproduced that positional pattern, though one response per pair differed from its historical recording by at most 0.000000013 per score. This repeat variation was much smaller than the 0.1156 difference observed when changing the batch for the package example. Keep repeated runs separate from the original counts.

Google describes independent attention and warns about numerical variation from [batch packing](https://aistudio.google.com/docs/decisions-api#calibration-migration). These observations are consistent with position and length effects. They cannot identify the server algorithm. They give no evidence that a question used a sibling’s meaning. Compare by response key, retain the exact request for replay, and report changes to delivered guidance separately from changes to labeled accuracy.
