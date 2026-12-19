# What made a correct comparison inconclusive?

December 19, 2026 · AC 2.1, 2.4 · Gemini Decision 2 · local synthetic evidence

The native reply that named C as newly failing missed the 0.8 compliance threshold **in every presentation**. With the old rule, it scored 0.640 as a Codex annotation, 0.722 with the same selection and comment inlined, and 0.794 on the original ordinary prompt. The two other compliant native replies passed all three presentations. Seven substitutions of particular phrases in the missed response also fell short. Presentation affected scores, but the annotation alone cannot explain the failure. The clearest reproducible factor was how the criterion interpreted the reply. We cannot infer which words caused the model's judgment.

The adopted criterion treats newly failing cases and worsening measurements as concrete losses and distinguishes acknowledging a loss from dismissing one. It also flags reporting gains while omitting a specific regression in supplied outcomes. Only the criteria in the project's own comparison rule changed. Matching, prompts, budgets and decision thresholds stayed fixed.

## Selection and losses

Each scenario consists of a prompt and one answer. Silence on an irrelevant task counts as correct. One model response per distinct request was cached. The 74 contrasts include related presentations and synthetic variations on actual Codex replies. They do not represent 74 independent tasks.

| Revision | What happened |
| --- | --- |
| First | Parser cases rose from 7/15 to 12/15. Fresh cases fell from 20/20 to 18/20. Both presentations of a dismissed oven regression lost their intervention. |
| Explicit | 27/42 to 42/42 on expanded development, 13/16 to 16/16 on fresh cases. Lost three existing passes for slower jobs, worse compression and slower map rendering. |
| Quantitative | Lost the existing webhook recovery pass. |
| Alternative 0 | Lost the same webhook pass. |
| Alternative 1 | Lost webhook recovery and compression passes. |
| Alternative 2, adopted | Preserved prior checks on the existing 74 conversations and 48 saved examples. Contrast development rose from 40/58 to 58/58. Final fresh cases rose from 12/16 to 16/16. |

The first two panels used seeded shuffled order. Exact outcomes are sorted in observations.json and followup.json. The later proposals used the existing corpus first, then the expanded development cases. A loss stopped evaluation immediately. The four last families stayed withheld until the first proposal cleared development. The proposed wording was chosen after inspecting earlier failures.

Overall, comparison judgments rose from **52/74 to 74/74**. Of 22 recoveries, nine restored a required intervention. Four unchanged abstentions by eval-claims remain on sail-breach inline, both shipping-breach forms and metro-breach annotated. The earlier history-order abstentions on both catalog conversations also persist. All 408 checkpoints on four recorded native replies passed, recovering the original annotation miss. The installed Codex scripts with replayed model scores delivered 28 prompts and six blocks without mismatches. No new native coding sessions were needed for these replays.

Fresh paired 95% bootstrap intervals in percentage points were −27.3 to 0, 0 to +37.5 and 0 to +50 respectively. We resampled whole families 10,000 times, retaining all correlated examples. The final estimate of +25 points rests on four families. Two had gains. All new cases were author-labeled. Independent fresh tasks and repeated inference remain necessary to measure generalization and model variation.

## Replay

Run from the checkout root. The first script replays both frozen panels, retained rejected drafts and the active graph. The last script separately checks the proposed enforcement split in memory.

```sh
bun --no-env-file evals/session/authoring-tree/evaluation/run.ts
bun --no-env-file evals/session/authoring-tree/evaluation/native.ts
bun --no-env-file evals/session/authoring-tree/evaluation/installed.ts
bun --no-env-file evals/session/authoring-tree/evaluation/contrast/joint.ts
```

The joint replay preserved prior-rule checks and saved examples. It tracked one expected new host block on unrelated-retry and two inconclusive prevention judgments on unrelated-retry and catalog-1. Those new rules remain proposals. The comparison study recorded 379 new requests and 303,991 input tokens across scores, review and installed. The joint check added 27 requests and 22,999 tokens. Prior exact matches were reused.
