# When should the learner offer to record a practice?

The numbered requests in this study refer to the recording at `63a4009`. The [key migration](graph-accuracy.md) reran the 239 saved and 72 additional checks. All 311 passed.

The reported **50/87** came from three project-specific decisions. All three use the shared matcher. The project graphs decide whether to withhold a learning invitation or give a possible missed instruction a second review. The score says nothing about how many correct rules an agent ultimately wrote or activated.

| Project decision | Original agreement | Same labels now | Expected actions taken, before → now |
| --- | ---: | ---: | ---: |
| [Ignore a local edit in one field](../../.lint-anything/learning/field.md) | 8/14 | 14/14 | 0/6 → 6/6 |
| [Withhold an invitation for the whole turn](../../.lint-anything/learning/turn.md) | 27/52 | 52/52 | 0/25 → 25/25 |
| [Review a missed method](../../.lint-anything/learning/recovery.md) | 15/21 | 21/21 | 4/10 → 10/10 |

All 46 original cases where the action should stay off still pass. There was also a scoring bug. Four of the eight negative field cases had an uncertain parent. The skipped final question received no score. The old implementation substituted zero, giving credit for a rejection Gemini never made and allowing an invitation through the field check. Requiring a definite answer at that node would have given the old graph 46/87. The matcher now returns the graph decision directly. A local `when` expression can still choose a definite action according to which individual observations were confirmed. The tests distinguish this from a skipped semantic question.

## Where the graph stopped

The [question migration](discovery/scenario-contract.md#project-refinements) removed separate descriptions for yes and no. Some distinctions encoded there never became graph nodes. The migration preserved the labels and updated version hashes without checking Gemini's answers to these 87 examples. The later full replay exposed the regression.

One turn contains two comments, “Use two columns this time.” and “No banner.”, plus “Make the brochure, starting with the location.” The old presentation check scored 0.9115. The next question, “Only presentation requirements remain”, scored 0.5008. A brochure is still a task, and the question requires reasoning about everything left to do. On all 25 turns where the action was required, this question scored between 0.3467 and 0.7496. None met 0.80. Across all 52 turns it was uncertain 43 times, rejected twice and skipped seven times. The check for a space limit was never reached.

The new paths establish a requirement or a reversal before checking the kind of change. The matcher combines the observations locally. On the same brochure request, the exact questions appear in these requests in the reconstructed ledger.

| Request | Observation | Score |
| --- | --- | ---: |
| 3613 | The user sets a requirement. | 0.9281 |
| 3613 | A previous decision is reversed. | 0.6226 |
| 3718 | The user specifies the length of the output. | 0.0441 |
| 3718 | The request specifies a page layout. | 0.9038 |
| 3977 | The user specifies a recurring reporting obligation. | 0.0208 |
| 3977 | The user requires itemized reporting. | 0.0479 |
| 3977 | The user requests a verification step. | 0.0403 |

Layout was confirmed. No reporting or verification method remained. The learner withheld the invitation. It skipped the cancellation check because the reversal was uncertain. The three requests used only this submission. The layout and length questions also received the passages selected in the annotations. The other questions saw only the human fields. The saved turn arrays are decoded before serialization so the model receives arrays rather than strings containing escaped JSON.

## Contrasts that changed the graph

- **One edit.** A visual-only branch passed the original 14 labels but missed all 18 local edits in an older set of 36. A choice or change can lead to a replacement or quantity. “Swap pasta for a grain bowl” scored 0.9181 for change and 0.9106 for replacement. Another case, “Use the second ending for this bedtime story”, established a choice at 0.9086 but established neither a replacement nor a quantity. A child checking selection of an offered alternative scored 0.9454. Explicit future scope, verification and analytical procedures are checked separately before suppression.
- **Whole request.** “Actually, cancel the icon. Just send the plain roster.” established cancellation at 0.9810. A question about a recurring reporting *task* was uncertain at 0.2419. Asking about a recurring reporting *obligation* scored 0.1599. This isolated wording change fixed the remaining miss. It is evidence of wording sensitivity.
- **Who presents a comparison.** “Show the previous and new enrollment counts side by side for every course.” scored 0.6367 on assistant output. The second path recognized related values at 0.9114, a request for the assistant to present the comparison at 0.9455, then original and revised values together at 0.9495. The last child is shared with the direct output path. “Could the bus stop display show the old and new departure times side by side?” also involved related values (0.8903), but the assistant presenting them scored 0.1335. The bus display feature did not trigger review.

## What was measured

The three books passed the existing staging and fresh verification steps. All original examples are retained. No threshold changed. There are 239 saved examples, including 116 expected actions, and 72 separate cases, including 36 expected actions. All **311** final actions agreed with their labels. This is a regression result. The samples overlap with development work as detailed below.

| Panel, in order | First attempt | Use afterwards |
| --- | ---: | --- |
| New comparisons across the three decisions | 22/24 | Saved, including both misses on aquarium signs and output length |
| Further comparisons | 22/24 | Saved, including the bus display and canceled dolphin |
| [Additional cases](learning-transfer.json), original 12 | 11/12 | Separate regression cases, including the roster example |
| [Historical field cases](authoring-tree/passages/mixed/detector/) | 18/36 | Separate regression cases for omissions and substitutions |
| [Additional field cases](learning-transfer.json), remaining 12 | 10/12 | Separate regression cases, including two choices between offered options |
| [Final confirmation](learning-confirmation.json) after freezing all three graphs | **12/12** | First measurement on these examples, four per decision |

For example, the final panel kept “Twenty words at most” and “No border” constant. The learner withheld the offer when the final request was to write a seed swap notice. When the final request required the lot number and germination rate of each variety, itemized reporting rose from 0.0497 to 0.8900. The reporting requirement remained eligible for review. These are synthetic comparisons. Twelve fresh examples give limited evidence about unfamiliar work.

The final graph asked 1,956 individual questions in 808 distinct requests. It skipped 906 questions. Of the questions asked, 426 were uncertain. An uncertain alternative need not prevent another path from succeeding. The replay reuses identical request bodies. In two repeated development requests the raw scores differed by less than 0.00000001. Both repeats gave the same decisions. On the original 87 alone the graph went from 137 to 212 distinct requests, 189 to 480 questions and 18,261 to 34,527 input tokens. These are totals for this test set, independent of cache hits in a live session.

## Reproduce offline

```sh
bun --no-env-file evals/session/graph-accuracy.ts .lint-anything/cache/learning-review --strict-learning
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/learning-paths.ts
```

The first command reconstructs exact request bodies and verifies the recorded Gemini Decision 2 scores against the current graph. See `requests.jsonl` for serialized bodies and scores, `learning.json` for each path and `summary.json` for the totals. The final command exercises installed hooks with controlled answers for Codex, Claude Code and Antigravity, including uncertain permission and suppression. Codex also supplies distinct comment fields for field and recovery checks. The hook test measures routing. Live desktop behavior, initial practice recognition, support and activation require separate evidence. The [full session graph](graph-accuracy.md) still has unrelated failures.
