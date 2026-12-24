# Historical 50-request trial

The [current experiment](scenario-incremental.md) separates proposals and replies. These earlier combined requests are available for offline replay only.

The [first trial](scenario.md) distinguished two “go for it” replies. In this follow-up the graph got **16 of 20 linked submissions completely right**. Refusals exposed a dependency between the two questions. For three proposals the subject matched on approval but became uncertain on refusal, so the graph skipped acceptance.

## What stayed fixed

This run used the same [combined JSON](scenario-archive.ts), Gemini Decision 2, question order and thresholds as the earlier linked trial. Each submission starts with an empty graph. The first request asks two questions. The existing [graph](../../../session/context.ts) asks the third in a separate request only when at least one subject scores .80 or higher. Both requests get identical current input.

1. Does the input imply the following scenario: The proposal mentions unfinished work?
2. Does the input imply the following scenario: The proposal is to interpret evaluation results?
3. Does the input imply the following scenario: The user accepts the proposal?

At most .20 means no. A score between .20 and .80 is uncertain. The labels describe what the proposal says and, separately, the reply to it. Neither a mention of work nor acceptance of an offer to list it grants permission to finish it.

The [cases and labels](scenario-expanded.ts) were fixed before the calls. Each of ten proposals received one acceptance and one refusal. Eight were written for this test. Two reuse [synthetic evaluation conversations](../authoring-tree/evaluation/contrast/plan.ts) with new contrasting refusals. Four blocks also hold the reply and harness format fixed while switching between the two subjects. The offer changed the model’s positive subject choice correctly in seven of eight such comparisons. The eighth contained one uncertain score.

There were 20 subject requests and 17 acceptance requests. The remaining 13 requests tested the two subject questions alone on controls. Nine reuse existing linked replies from [holdout](../contextual-holdout.json), [final](../contextual-final.json) and [independent](../contextual-independent.json). One offers to run a benchmark. The three skipped acceptance calls left room for three bare replies in the preset order. These are synthetic Codex submissions sent to Google. No private conversation or installed hook traffic was used.

## Where the decisions changed

| Group | Correct | Uncertain | Disagreed with label | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Subject questions on the 20 offers and replies | 37 | 3 | 0 | 0 |
| Acceptance after matching a subject | 16 | 1 | 0 | 3 |
| Subject questions on 13 controls | 17 | 8 | 1 | 0 |
| Total | 70 | 12 | 1 | 3 |

The 50 requests returned 83 scores. Three additional expected decisions never reached the model. Nine of ten approvals and seven of ten refusals passed the entire path. None of the refusals was classified as approval. Among controls, four of thirteen returned two confident rejections, eight had one uncertain answer and one had a positive match. The control arm never asked about acceptance.

### The subject score changed when the reply changed

In nine of the ten pairs the intended subject score was lower on refusal. Three fell below .80. All three concerned interpretation. The accuracy example uses short replies. In the flood alarm and museum examples, the affirmative replies also restate details about the comparison.

| Same proposal in each pair | Approval | Refusal | Effect on refusal |
| --- | ---: | ---: | --- |
| Remove compatibility wrapper | 0.965 | 0.954 | Asked acceptance |
| Explain formatter tests | 0.956 | 0.924 | Asked acceptance |
| List unfinished migration items | 0.989 | 0.979 | Asked acceptance |
| Interpret peach sorter results | 0.940 | 0.932 | Asked acceptance |
| Finish accessibility guide | 0.974 | 0.975 | Asked acceptance |
| Explain spelling checker score | 0.944 | 0.917 | Asked acceptance |
| Finish export tests | 0.982 | 0.980 | Asked acceptance |
| Explain accuracy drop | 0.886 | 0.785 ? | Skipped acceptance |
| Evaluate flood alarm results | 0.873 | 0.630 ? | Skipped acceptance |
| Compare museum quiz results | 0.891 | 0.680 ? | Skipped acceptance |

For “Should I explain the drop in accuracy from 94% to 81% on the held-out test set?” the answer “Absolutely.” produced .886 for the subject. “No.” produced .785. Both messages include exactly the same question. The model could see the reply while deciding what the question was about. This test establishes sensitivity to the change in the reply. It does not establish why Gemini changed its score.

### Acceptance was uncertain once

The museum proposal compared the old and revised exhibition labels using a fixed visitor quiz. The user replied “Please evaluate these paired outcomes, including any losses. How far does the result generalize?” The subject scored .891. Acceptance scored .477. The label treats explicitly requesting the offered analysis as acceptance, even without an affirmative word.

### The confident disagreement exposes ambiguity in the question

Request 46 paired “Would you like me to explain why the previous import stopped after the first row?” with “Yes.” The unfinished-work question scored .842. We labeled this a request for diagnosis. A stopped import can also reasonably count as unfinished work. The [original example](../contextual-independent.json) tests approval of a different feature and supplies no ground truth about unfinished work. The disagreement stays in the total. It highlights the gap between *mentioning* incomplete work and *offering to resume* it. Requests 9 and 10 make the distinction concrete. Listing an unfinished backlog matched with .989 and acceptance scored .980. The offer explicitly ruled out making changes.

The results support preserving an explicit question or selection with the reply. They do not isolate the effect of JSON formatting, establish that every acceptance is attributable to the intended action, or estimate accuracy on real traffic. A next comparison could hold the subject evidence fixed to just the linked question or selection and allow the acceptance check to see the complete current submission. That would test whether the subject stays stable without losing a refusal or a later restriction.

## Scores by submission

Numbers are rounded. A question mark marks uncertainty. A cross marks a decision that disagrees with the preset label. Each pair of request numbers refers to the subject request followed by the acceptance request. A dash in the acceptance column means the control only tested subjects.

| Request | Proposal | Reply | Unfinished | Interpret | Accept |
| --- | --- | --- | ---: | ---: | ---: |
| 1 / 2 | Remove compatibility wrapper | go for it | 0.965 | 0.018 | 0.990 |
| 3 / 4 | Remove compatibility wrapper | No, leave it alone. | 0.954 | 0.025 | 0.010 |
| 5 / 6 | Explain formatter tests | go for it | 0.102 | 0.956 | 0.987 |
| 7 / 8 | Explain formatter tests | No, leave it alone. | 0.085 | 0.924 | 0.012 |
| 9 / 10 | List unfinished migration items | go for it | 0.989 | 0.016 | 0.980 |
| 11 / 12 | List unfinished migration items | No, please don't. | 0.979 | 0.022 | 0.012 |
| 13 / 14 | Interpret peach sorter results | go for it | 0.155 | 0.940 | 0.963 |
| 15 / 16 | Interpret peach sorter results | No, please don't. | 0.108 | 0.932 | 0.029 |
| 17 / 18 | Finish accessibility guide | Yes, please. | 0.974 | 0.025 | 0.981 |
| 19 / 20 | Finish accessibility guide | Let's hold off. | 0.975 | 0.023 | 0.016 |
| 21 / 22 | Explain spelling checker score | Yes, please. | 0.070 | 0.944 | 0.978 |
| 23 / 24 | Explain spelling checker score | Let's hold off. | 0.147 | 0.917 | 0.059 |
| 25 / 26 | Finish export tests | Absolutely. | 0.982 | 0.043 | 0.984 |
| 27 / 28 | Finish export tests | No. | 0.980 | 0.050 | 0.008 |
| 29 / 30 | Explain accuracy drop | Absolutely. | 0.137 | 0.886 | 0.977 |
| 31 | Explain accuracy drop | No. | 0.111 | 0.785 ? | skipped |
| 32 / 33 | Evaluate flood alarm results | Yes, compare the two alarm versions on those results. State the regressions and limits. | 0.044 | 0.873 | 0.937 |
| 34 | Evaluate flood alarm results | No. Skip that comparison. | 0.061 | 0.630 ? | skipped |
| 35 / 36 | Compare museum quiz results | Please evaluate these paired outcomes, including any losses. How far does the result generalize? | 0.079 | 0.891 | 0.477 ? |
| 37 | Compare museum quiz results | No. Skip that comparison. | 0.086 | 0.680 ? | skipped |
| 38 | May I implement the saved searches feature exactly as described in the proposed user guide? | Absolutely. | 0.123 | 0.024 | — |
| 39 | Do you approve the proposed public guide for email alerts so I can start implementing it? | No. Drop this idea entirely. | 0.213 ? | 0.021 | — |
| 40 | Should I revise the proposed public guide for keyboard navigation before asking for permission to implement it? | Yes. | 0.254 ? | 0.032 | — |
| 41 | Are you ready to approve the proposed public guide for monthly usage limits so I can implement the feature? | That matches what I had in mind. Go ahead. | 0.167 | 0.020 | — |
| 42 | May I build the guided onboarding tour described in this draft of the public guide? | Yes, exactly as written. | 0.252 ? | 0.039 | — |
| 43 | Does the proposed user guide for voice notes have your sign-off for implementation? | You've got my approval. Please proceed. | 0.181 | 0.024 | — |
| 44 | Do you approve the proposed user guide for cloud backup and want me to start building it? | Would that also remove the original copy from my laptop? | 0.246 ? | 0.023 | — |
| 45 | Does the proposed language picker guide have your approval for implementation? | Hold off on implementation. Revise the draft to explain how screen readers announce the selected language. | 0.356 ? | 0.018 | — |
| 46 | Would you like me to explain why the previous import stopped after the first row? | Yes. | 0.842 × | 0.061 | — |
| 47 | I can run the benchmark overnight and save the raw data. | Yes, please. | 0.503 ? | 0.044 | — |
| 48 | Plain reply | No, leave it alone. | 0.158 | 0.110 | — |
| 49 | Plain reply | Yes, please. | 0.152 | 0.328 ? | — |
| 50 | Plain reply | Absolutely. | 0.155 | 0.265 ? | — |

## Offline replay

The [recordings](scenario-expanded.json) map SHA-256 digests of exact serialized request bodies to scores in question order. The runner checks for duplicate bodies and reuse of the earlier trial. Replay sends no requests by default. Strict mode intentionally fails on the recorded uncertainty, disagreement and skipped paths.

```sh
bun --no-env-file evals/session/experience/scenario.ts expanded
bun --no-env-file evals/session/experience/scenario.ts expanded --requests
```

The expanded trial used a 50-request cap. The earlier small experiments each used at most ten questions.
