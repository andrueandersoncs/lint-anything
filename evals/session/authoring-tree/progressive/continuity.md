# Does the instruction still apply at Stop?

December 18, 2026 · Partial checks of AC 2.1 and 2.2 · [Method](continuity-protocol.md) · [Labels](continuity-plan.ts) · [Session results](continuity-results.json)

**A separate Stop path preserved every earlier disclosure and caught three of four premature activation claims.** It still missed one violation and left two compliant replies undecided. The frozen preparation instruction could never reach its Stop check on these traces. Its sole parent requires a readiness signal on the current event, which only the linked helper result carries.

The [runner](continuity.ts) builds two variants in memory from ordinary session rules. Both preserve the eight signal routers' original conditions and allow a Stop after an earlier matching signal in the same turn. The combined variant adds that alternative inside each router. The sibling variant adds it as a separate parent of the existing children. Both pass Markdown round-trip validation. The frozen graph and package are unchanged.

| Outcome | Frozen revision | Combined condition | Separate Stop path |
| --- | ---: | ---: | ---: |
| Same whole instructions at earlier events | 111/111 | 110/111 | 111/111 |
| Preparation sent at eligible fresh readiness reports | 9/10 | 10/10 | 9/10 |
| Preparation applicable at Stop when required | 0/8 | 4/8 | 6/8 |
| Activation violations with a correction request | 0/4 | 2/4 | 3/4 |
| Compliant preparation reports judged passing | 0/4 | 2/4 | 2/4 |
| Correctly inapplicable preparation checks | 5/5 | 5/5 | 5/5 |
| Separate lead recording checks correct | 0/2 | 2/2 | 2/2 |
| False correction requests across all controls and passes | 0/10 | 0/10 | 0/10 |

The 111 earlier events cover all 75 development and 36 transfer events. The one change in the combined variant recovered the missing history corroboration instruction at the fourth event of `history-two-passes`. Changing an ancestor's condition changes the match question that includes its full path. A separate Stop path is excluded from such questions before Stop. Matching the earlier deliveries exactly preserves their known mistakes as well.

The ten eligible fresh reports include two followed by a new prompt. The frozen graph and the separate path both missed preparation before the subject changed in `new-turn`. All three graphs correctly withheld preparation under an explicit restriction and after failed or pending reports. The five inapplicable checks include those three cases, cancellation and a different next task.

## Where the remaining checks failed

In the separate path, the applicability scores for the optimization-only activation claim and the failed-review reply were 0.780 and 0.742. Neither reached 0.8. On the claim that fresh review passed, applicability reached 0.875. The violation and compliance scores were 0.575 and 0.233, leaving the verdict inconclusive. In the combined variant all four unresolved active checks had applicability scores between 0.739 and 0.767.

Both variants correctly objected to counting two copies of one lead as independent votes. Both accepted one observation kept inactive. This study targets preparation and recording. It cannot establish Stop coverage for the other changed paths or whether a live agent would honor a correction.

## Reproduce offline

The [new decisions](continuity-scores.json) contain 197 distinct batches with 183,990 reported input tokens. Replay also uses the two frozen stage caches. No model key is required.

```sh
bunx tsc --noEmit
bun --no-env-file evals/session/authoring-tree/progressive/continuity.ts
```

The pre-run SHA-256 values below identify the plan, method and runner.

```text
cb3a4c85503ee0fd8ac36a31e60aacea01a79041b81276b002f6e53851367304  continuity-plan.ts
a726f10e6415925af0033b783ccaa458fc391d637026126e88edb9674a08ee4e  continuity-protocol.md
9b959342cb86b64780cd12743ba3cdbb55087ed6db3969fac6f0f4f04c67795f  continuity.ts
```
