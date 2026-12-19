# Independent confirmation after the revision

The preceding candidate failed the zero-unwanted-offer gate. Its original results are frozen. This confirmation concerns the revised attribution, withdrawal, actor, novelty and file checks only. Use the [same protocol](../protocol.md) on twelve new domains from [panel.ts](../panel.ts), 144 new examples. Run one panel, include all generated cases and preserve any failures. Do not combine panels or add more examples to improve significance. Require the identical acceptance criteria against installed revision 3f0282d plus the 692 regression examples, 22 downstream pairs, fresh timing and local checks. The last two trials use prewritten practices and synthetic prompts. Do not infer performance in real user traffic.

Frozen before generation on December 19, 2026. SHA-256 for the packaged prompt is `4e3a41e9bb6e7e374fc8a27231a225fa15f58b8fbed7664741400e3c4d226911`.

## Results

[The packaged comparison](independent.json) used a separate Claude Sonnet 5.5 process to author synthetic tasks under the protocol and Gemini Decision 2 to evaluate them. The ordered panel SHA-256 is in [qualify.ts](qualify.ts). The installed hook was built from 3f0282d. The revised hook was built from 6c19aac. This comparison is independent of development examples, with generated labels and one model decision per distinct input. It measures invitations to review a practice. It cannot establish that a human would endorse each label or that an agent would write a correct rule in production.

| First exposure | Installed | Revision |
| --- | ---: | ---: |
| Direct method in request | 21/24 | 23/24 |
| Direct method in comment | 23/24 | 23/24 |
| Endorsement | 12/24 | 24/24 |
| Unwanted session invitation | 3/72 | 1/72 |
| Unwanted file suggestion | 2/144 | 0/144 |
| Provider requests | 592 | 933 |
| Decision-model input tokens | 414,549 | 513,672 |

Fourteen additional correct invitations and zero losses give a gain of 19.4 percentage points [11.1, 29.2]. Estimated extra input cost was $0.069 [$0.058, $0.081] per thousand mixed prompts at $0.10 per million tokens. Both paired 95% intervals passed their thresholds. No new unwanted offers, interventions or direct recording occurred. One existing unwanted offer **failed the absolute zero gate**. All fixture labels stand.

### Where the three disagreements arose

- [confirm-5-10](panel-5.json) included praise and a rejection of an emoji in a specific headline. Both versions invited review. The revised hook treated “No emoji.” as a surviving method at 0.93. A local refusal can resemble a general style preference. It supplied no evidence of recurrence.
- [confirm-8-1](panel-8.json) asked for a CSV beside every chart so the user could check the values. The whole turn scored highly for a practice but was also flagged as possible product behavior. The isolated human field scored 0.78, below the 0.8 requirement for a direct method on that path.
- [confirm-11-5](panel-11.json) asked for corrections under a heading while leaving the original text unchanged. The follow-up scored a restriction at 0.22. This exceeded the maximum 0.20 for a clear absence of restrictions. It is reasonable to investigate whether preserving a source document restricts the whole turn. The study retains the original positive label.

[Regression replay](regression.ts) compares the current package with the frozen revision by task. A new loss or new unwanted suggestion fails the local suite. The [strict qualification](qualify.ts) continues to fail even when the frozen result reproduces.

### Deadline diagnosis

The [fresh timing trial](timing.json) used the 18 original positives and three direct methods in alternating order. The revision invited 20/21 versus 9/21. All three targeted cases succeeded. Candidate p95 was 1,466 ms, including one 5,043 ms interrupted hook on the accessibility audit (spruce). This lost one previously correct invitation and failed the deadline gate. The saved event reports four requests, incomplete usage and an interruption. The incomplete record cannot identify the stalled operation or support a full cost comparison.

[Six additional diagnostic pairs](timeout.json) retained individual model request durations. Every pair succeeded with uncached decisions. Median times were 412 ms installed and 383 ms revised. The revision asked one additional turn-permission question per prompt. These diagnostics do not replace the interrupted observation. The production deadline and installed bundles remain unchanged.

Run the strict checks from the repository root after building and packing. Both commands exit 1 on the frozen failures. The local runner separately verifies the saved results in reproduction mode.

```sh
bun --no-env-file evals/session/authoring-tree/passages/mixed/direct/confirmation/qualify.ts
bun --no-env-file evals/session/authoring-tree/passages/mixed/latency.ts offline confirmation
```
