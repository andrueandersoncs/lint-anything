# Finding the file behind a lint result

[Line 35 of the running reference](../../../../skills/lint-anything/references/running.md#L35) defines the mapping. The [active rule](../../../../.lint-anything/session/finding-rule.md) shows how to keep every directory in a printed rule name. Its examples distinguish flat names from nested names. This is the fourth report practice, bringing this project's graph to 25 enforceable rules and seven routing conditions.

## What failed

- The [earlier draft](../findings/README.md) produced conflicting judgments on a missing directory. In the [wording study](study.ts), concrete examples resolved the conflict, but some variants still triggered on a rename request.
- The first verified draft missed correction credit for a two-directory name. A second draft missed the dropped folder in a one-directory name. [Packaged hook replay](confirmation.ts) preserves both failures. Both examples became development data. The final [source and transfer check](verify.ts) includes full retry sequences.
- Two candidate parent conditions affected the model's other scores. The broader one changed an exit-status decision on a price formatter question. The narrower one changed three decisions on an existing false-positive rule. [Peer replay](peers.ts) pins the affected prefixes and outcomes. The deployed instruction has its own applicability condition at the root. It can match alongside other rules. The price of adding it is visible in the input token count.

## Local evidence

| Comparison | Result |
| --- | --- |
| Earlier graph versus deployed graph | Identical prior decisions, disclosures and correction credit on 248 examples with 227 distinct prefixes |
| Earlier examples, before and after | 503 to 502 Gemini Decision 2 requests, 562,508 to 605,111 input tokens (+7.6%) |
| 24 additional examples with the originals removed | 71 requests and 78,218 input tokens on the expanded graph |
| [Learning continuity](continuity.ts) | Both graphs invited 12/12 distinct practices and 0/12 duplicates. The expanded graph also suppressed all four covered practices. |
| [Installed hooks](confirmation.ts) | Seven correct interventions and credited retries, five silent controls. Three sequences and two controls were written after selection. |
| [Native Codex comparison](native.ts) | Both static instructions and rules alone gave 4/4 correct answers. The rules arm sent the expected guidance on three requests and stayed silent on the greeting. |

These are author-written cases. Codex used gpt-6.3-astra and disposable checkouts. The paired tasks asked for paths and a greeting. Neither arm opened the target files. This small comparison does not establish general equivalence or test a debugging workflow. Learning starts at the duplicate check with discovery held fixed. [Recorded usage](usage.json) covers the indicated decision requests, excluding tuning and coding-agent usage.

[Native execution](execution.ts) used the installed graph and a fresh ephemeral Codex session. The client recorded a successful `bun sample.ts` and Codex returned its expected output. The result and Stop traces lacked status evidence. Keep the client receipt distinct from what a hook can verify independently.

## Reproduction

After building and packing from the repository root, run the following with recorded decisions and responses.

```sh
for check in study verify peers continuity confirmation native execution; do
  bun --no-env-file "evals/session/conversion/lookup/$check.ts" || exit 1
done
```
