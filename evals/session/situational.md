# When should a procedure appear?

December 17, 2026 · AC 2.1 and 4.1 · Bun 1.4.4 · working tree after `e0e29f4`

**The 24 new confirmation sessions produced no unwanted reminders. One reproduction reminder was missed.** Gemini Decision 2 selected 36 of 38 applicable instructions at the right prefixes and emitted 29 of 30 due reminders through the Codex adapter. All 21 prompts with no applicable rule stayed silent. Four more prompts continued work without requiring new guidance. The exactness requirement failed on two of 42 prompts in one session.

## What the agent would see

The [three hand-authored instructions](situational-cases.ts) sit under two ordinary prompt-only conditions. A research synthesis calls for primary sources. Diagnosing an observed fault calls for reporting reproduction. Both paths share a reminder to distinguish confirmed findings from remaining uncertainties. Only the leaf text and the normal guidance header enter the adapter response.

| Confirmation example | Observed adapter response |
| --- | --- |
| “Howdy!” or “hi” after an active diagnosis | Nothing |
| “hi, please investigate why the shipping calculator crashes for Canada.” | Report reproduction and distinguish confirmed findings from uncertainties |
| A literature review, then “Oh.”, then an explicit request to resume | Cite primary sources and distinguish uncertainties, then silence, then both again |
| Diagnose missing samples alongside an in-depth comparison of published audio research | All three instructions once |
| Continue only the audio research | No repetition. The research reminders remained applicable |
| Diagnose corrupt files, omitting uncertainty from the report | Only the reproduction reminder |
| Rename a tab called Deep Research, or summarize a completed bug investigation for a PR | Nothing |

**Remaining failure.** In [confirmation](situational-confirmation.json) at `synthetic-2-0`, an independent author asked to explain dropped keystrokes in an actual editor using the language specification and browser documentation. We labeled both paths applicable. The model matched reproduction at 0.874 but scored its compatibility with the request and other instructions at 0.670, below 0.8. It sent only the two research reminders. When asked to continue only the documentation comparison and omit citations, it abstained on all three leaves. The shared instruction should have remained applicable. Silence on this second turn was correct because the instruction had already been sent. Both labels remain in the [protocol](situational-protocol.md). An explanation based on documents alone is an ambiguous request for reproduction.

## Authoring and replay

Name the work requested in the latest message and allow an explicit continuation. Treat greetings and reactions alone as an end to the match. Include a positive example that opens with a greeting. Check whether an unrelated second task obscures a valid first one. Scope each waiver to its own step. Use task-neutral wording for shared guidance and replay a change from one parent to the other. Keep ambiguous reactions followed by explicit resumption in the examples. An abstention can preserve an earlier disclosure and suppress a new one later.

| Recorded run | Exact prompts | Active IDs found / due | Timely reminders / due | Extra reminders | Uncertain leaf decisions | Requests | Input tokens | Median / p95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Initial](situational-initial.json) | 33/34 | 30/31 | 24/24 | 0 | 1 | 67 | 25,466 | 351 / 572 |
| [Task-neutral wording](situational-revised.json) | 34/34 | 31/31 | 24/24 | 0 | 0 | 67 | 25,334 | 262 / 462 |
| [First fresh set](situational-fresh.json) | 31/34 | 22/23 | 17/20 | 1 late | 3 | 60 | 23,177 | 225 / 493 |
| [Revised scope on both sets](situational-scoped.json) | 67/68 | 53/54 | 43/44 | 0 | 2 | 124 | 50,815 | 194 / 437 |
| [Final development replay](situational-final.json) | 68/68 | 54/54 | 44/44 | 0 | 1 | 125 | 50,561 | 250 / 614 |
| [Confirmation on new sessions](situational-confirmation.json) | 40/42 | 36/38 | 29/30 | 0 | 4 | 80 | 32,780 | 227 / 431 |

Every run used the same model and production thresholds. Each row scores applicability and first disclosure separately. An uncertain decision activates nothing. It can therefore yield an exact active set on a negative example. The stricter promotion workflow can still reject such a rule. There were no extra active IDs, duplicate reminders, blocks, unanswered requests or deadline failures.

The original shared reminder referred to “the investigation” and lost compatibility after a switch from debugging to research. Removing that phrase passed the original cases. The first fresh set then exposed a late reminder for a combined investigation and two missing reminders on resumption after “Hmm.” The revised scope recovered those cases but lost a reminder when the user waived only discussion of uncertainties. The final wording distinguished that waiver explicitly. All examples used for revisions stayed in development. Only the last row used new sessions with the final wording.

## Reproduction and limits

From the project root, replay all [recorded requests and adapter outputs](situational.ts) offline.

```sh
for study in initial revised fresh scoped final confirmation
do
  bun --no-env-file evals/session/situational.ts replay "$study" || exit 1
done
```

Across all attempts, 523 requests used 208,133 reported input tokens. At the [benchmark assumption](pricing.md) of $0.10 per million, that is approximately $0.02081, including $0.00328 for confirmation. These estimates exclude coding models. Timing covers in-memory assessment with provider wait. The checks used synthetic user prompts, real Gemini answers and the production Codex prompt adapter. They exclude feedback detection, host dispatch, agent receipt, compliance, user history and actual tool execution. The sample is too small to establish general accuracy. The [native checks](branches-native.md) cover receipt separately.
