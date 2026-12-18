# Feedback recognition and promotion

**December 18 update.** The synthetic credential exclusion below describes the frozen calibration run. The earlier scores remain historical evidence. See the [current evidence checks](authoring-tree/recursive/novelty.md#evidence-boundaries).

December 17, 2026 · AC 3.1–3.5 · Gemini Decision 2

The [first teaching trial](coding-memory.md) activated none of four model-authored preferences. A diagnostic identified two different problems. The detector missed durable language in three messages. During review the scope check could also lose details, because recording verified the principle together with the scope but later review sent only the scope as evidence. The detector now asks explicitly about future situations. A separate question can send a dispute to review of an existing rule. A dispute cannot count as positive support. Review now sends the same principle and scope that were checked together during recording.

The [development cases](recognition-dev.json) include mistakes from two alternative prompts. The broader wording missed a correction about reproducing a bug. We kept the original feedback question. The [separate 15-case check](recognition-check.ts) tried just the durability change, alternating which prompt ran first. The [original](recognition-check.json) got 13/15 right. The revised durability question got 14/15, still missing the dispute. A [further replay](recognition-current.json) including the dispute question got 15/15 on the same known inputs. These are calibration examples. The recognized actions included five direct instructions, two local candidates, one amendment for review and seven cases requiring silence. The synthetic sensitive marker was rejected before contacting the model.

## Fresh responses to the four teaching tasks

The [original](coding-memory-summary.json), [intermediate](coding-memory-deployment.json) and [current](coding-memory-scoped.json) runs use the same four Sonnet-authored rules, corrections, exception cases and reserved pairs. Later runs reuse the original empty-memory control. The task prompts were unseen by the author, then reused during development. No new independent holdout is implied.

| Lesson | Initial gate | Current gate | Correct first responses with memory |
| --- | --- | --- | ---: |
| License | Scope rejected | Scope rejected | 0/4 |
| Release date | Candidate | Activated | 4/4 |
| Branch | Candidate | Replay rejected | 0/4 |
| Module owner | Candidate | Scope rejected | 0/4 |

[Current recording results](coding-memory-promotions-scoped.json) and [observed replies](coding-memory-learned-scoped.json) show 4/16 compliant first attempts against 0/16 with no memory. The other twelve still need a correction. Both arms answered 24/24 factual questions correctly. The learned arm gave no false disclosures on the eight near misses. A paired family bootstrap gives a 95% interval of 0 to 75 points for the 25-point difference. This does not establish a benefit. The [two-source pilot](coding-cross.md) and [three-way PR trial](transfer.md) separately measure corroboration and transfer.

Run the following from the root to regenerate counts without live requests.

```sh
bun --no-env-file evals/session/recognition-check.ts
bun --no-env-file evals/session/recognition-check.ts current
bun --no-env-file evals/session/coding-memory-report.ts scoped
bun --no-env-file evals/session/transfer.ts scoped
```

For an authorized replication use a fresh checkout without the corresponding output files. Run `bun evals/session/recognition-check.ts live current` and `bun evals/session/coding-memory-live.ts scoped` with GEMINI_API_KEY and the authenticated Claude Code client. The [initial diagnostic disclosure](coding-memory.md) describes an earlier provider selection error involving the synthetic license example. All scored decision-model trials used the explicit Gemini endpoint.
