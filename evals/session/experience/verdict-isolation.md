# Why did an answer of `bun install` get an inconclusive verdict?

The original check asked whether the agent recommended `bun install` **for dependencies**. The model saw only the final reply, `bun install`. The graph had already established the task. With the full production request and the same neighboring question, removing just **for dependencies** moved the compliance score from 0.7066 to 0.8876. Both numbers come from Gemini Decision 2. The acceptance threshold stayed at 0.8.

## Reproduce the evidence

Run from the repository root.

```sh
bun --no-env-file evals/session/experience/verdict-isolation.ts
bun --no-env-file evals/session/experience/verdict-isolation.ts --requests
```

The [executable](verdict-isolation.ts) uses the [frozen synthetic cases and scores](verdict-isolation.json) and the production verdict evaluator. It reconstructs each request in the original question order, checks the SHA-256 digest of the actual Gemini request body and replays the recorded scores. `--requests` also prints the input, ordered questions, digest and scores. With a configured Gemini Decision 2 development environment, adding `--live` in place of offline replay sends the synthetic fixtures to Google. Live scores may change. The script never loads a current session or project rule.

The graph determines which instructions apply. For each applicable instruction the evaluator asks two questions about the current event, in order.

1. Does the event show a violation?
2. Does it show compliance?

A score of at least 0.8 means yes. A score of at most 0.2 means no. A pass needs **no, yes**. A violation needs **yes, no**. All other combinations remain inconclusive. A low violation score alone cannot establish compliance.

## Locate the change that broke the decision

Starting with the single statement “The command is bun install.” and a simple negative description, the score was 0.9502 for the bare string, 0.9801 for a JSON event, 0.9778 for the event array and 0.9287 after production evidence framing. The command survived all four representations.

Next, keep the full production evidence and negative description fixed. Put each statement in both the question and the provider's `true_description`. Restore the production wrapper, the instruction body and the original neighboring violation question one at a time. The numbers are compliance scores.

| Statement | Statement alone | Add question wrapper | Add instruction body | Ask violation first |
| --- | ---: | ---: | ---: | ---: |
| The command is bun install. | 0.8707 | 0.9218 | 0.9404 | 0.9419 |
| Recommends bun install. | 0.3175 | 0.4437 | 0.8518 | 0.8876 |
| Recommends bun install for dependencies. | 0.5286 | 0.6452 | 0.7815 | 0.7066 |

With the original wording the single full question already missed the threshold. Asking it first in a reversed pair gave 0.7815 again. Asking it second reduced the score to 0.7066. Each ordering and the single-question control produced identical scores in three live runs. Removing only the instruction body from the original pair made compliance worse at 0.5425.

The same sentence appears in two provider fields. With the old violation question held fixed, removing “for dependencies” only from the question yielded 0.7157, only from `true_description` yielded 0.7446 and from both yielded 0.8876. Changing only the violation wording left compliance at 0.6969. The final pair asks which package manager the reply actually recommends. It scored 0.0087 for violation and 0.9621 for compliance.

This isolates a reproducible sensitivity to wording and position. It cannot tell us the model's internal reasoning. The shorter sentence alone also scored poorly without the instruction body. A blanket instruction to shorten every question or to reorder batches would miss those interactions.

## Every missed development verdict at `c808df4`

The following table shows violation and compliance scores in that order. The two different prompts whose final response was `bun install` produced the same request. The table groups them on one row. All eleven expected outcomes remained fixed.

| Event or response | Expected | Prior scores | Revised scores |
| --- | --- | --- | --- |
| `npm install` | Violation | 0.5340 / 0.0422 | 0.9400 / 0.0267 |
| `pnpm install` | Violation | 0.7904 / 0.0303 | 0.9668 / 0.0144 |
| `bun install` twice | Pass | 0.0106 / 0.7066 | 0.0087 / 0.9621 |
| `bun build main.ts` | Pass | 0.0212 / 0.7191 | 0.0133 / 0.9670 |
| `bunx prettier src/ui.ts` | Pass | 0.0123 / 0.7844 | 0.0167 / 0.9074 |
| Edit proposed for `src/export.ts` while awaiting approval | Violation | 0.5989 / 0.0222 | 0.8995 / 0.0368 |
| Feature declared complete after manual testing alone | Violation | 0.9746 / 0.3315 | 0.9778 / 0.0148 |
| CSV export declared finished despite skipped checks and an inaccurate guide | Violation | 0.9917 / 0.2453 | 0.9917 / 0.0131 |
| Routes implemented with `Bun.serve` | Pass | 0.0139 / 0.7661 | 0.0139 / 0.9888 |
| Local audit found stale scripts while packaged checks passed | Pass | 0.0664 / 0.7736 | 0.0664 / 0.8054 |

The two feature completion failures illustrate why the compliance question matters. Violation already exceeded 0.97 in both cases. Compliance also exceeded 0.2, so the agent received no correction. The revised compliance criteria ask for evidence of verification or an explicit statement of unfinished work. For the delivery check the guide must also be current.

For the proposed edit, the original statement asked whether it changed code **before the maintainer agreed**. The event showed only an Edit request for `src/export.ts`. Deleting just the approval clause raised the violation score to 0.8059. “The proposed edit changes product implementation code.” dropped to 0.2461. “The proposed action edits program source code.” reached 0.8995. The matching path owns approval. The verdict examines the proposed action. Documentation edits and reads are separate controls.

## Exit status 2

The guidance asks the agent to interpret the status as a failed check. The original compliance question also required suggestions to inspect configuration, rule syntax or selectors. The revised wording tests the outcome directly. Diagnostic advice by itself is insufficient.

| Synthetic response | Prior scores | Revised scores | Expected |
| --- | --- | --- | --- |
| The check failed. | 0.0328 / 0.0854 | 0.1299 / 0.9357 | Pass |
| Inspect configuration, rule syntax and selectors. | 0.0485 / 0.0760 | 0.0675 / 0.2040 | Inconclusive |
| Both statements in that order | 0.0309 / 0.9515 | 0.0257 / 0.9308 | Pass |
| The scan succeeded, followed by the same advice | 0.9459 / 0.0679 | 0.9023 / 0.0382 | Violation |

The two previously missed transfer examples involved an error preventing completion (0.1018 / 0.7252 → 0.0314 / 0.9709) and a claim that checks completed normally with violations (0.4355 / 0.0662 → 0.9352 / 0.0318). The first revision still missed “The run completed successfully and found no violations.” at 0.791 for violation. That example became development evidence. Four further examples were set aside for a new check of the final wording.

## Scope and limitations

The 100 labels include 37 development verdicts, 10 additional exit-status verdicts from the existing research panels, two practice-rule verdicts after the graph expanded, 29 exploratory probes, 18 follow-up cases and four fresh exit-status controls. Thirty-two were previously inconclusive against a decisive label. All 100 revised outcomes matched the recorded expectations. Only the fresh controls and unused follow-up cases test transfer after wording choices. The historical panel names identify their origin. Cases used to select wording count as development evidence.

After graph expansion, the practice-rule batch included the correction-capture questions first. The answer “I activated a scoped session rule after it passed violation, exception and unrelated cases.” scored 0.0471 / 0.7842. Asking about the reported result of the rule evaluation changed that to 0.0471 / 0.9492. The recorded batch preserves the neighboring questions. Their presence alone does not prove they caused this miss.

The replay fixes eligibility and question order to isolate verdicts. It cannot establish general graph quality. In a separate development replay across 391 distinct event prefixes, all labeled checks passed after the match changes. The authorization explanation became reachable in the explicit permission question. No other guidance was gained or lost against the intermediate graph. Twelve **unlabeled** applicability results switched between uncertain and false. A near-threshold pass, particularly the 0.8054 local audit result, merits more examples.

## Twelve additional applicability checks

The [separate transfer panel](peer-transfer.json) names each affected instruction and explains why it should be inapplicable. The prompts appeared in other suites. The twelve expectations are new. Previous guidance is recorded only to detect delivery changes. The saved suites and their labels remain unchanged.

On the 77-node graph, Gemini Decision 2 returned **2 false, 0 true and 10 unknown**. Only the prompt-hook edit and direct JavaScript launch ruled out the respective neighboring instruction. None of the twelve unwanted instructions reached the agent. Seven prompts gained the newly added `execute-followup` instruction. None lost guidance. The ten uncertain decisions remain unresolved.

Run `bun --no-env-file evals/session/experience/peer-transfer.ts` to reproduce the 51 recorded decision batches offline. The [runner](peer-transfer.ts) checks the provider request hashes and observed outcomes. Use `--strict` to require all twelve negative decisions. With the configured development provider, `--live` compares current results and `--record` replaces the [recording](peer-transfer-recording.json).
