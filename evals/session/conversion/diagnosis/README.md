# Explaining a specific finding

[The running reference](../../../../skills/lint-anything/references/running.md#L36) tells the agent to consult both the flagged item and the rule file. The [diagnosis instruction](../../../../.lint-anything/session/finding-diagnosis.md) asks for a concrete comparison. The [lookup instruction](../../../../.lint-anything/session/finding-rule.md) applies to requests for a file path. The [reason instruction](../../../../.lint-anything/session/finding-reason.md) explains why the CLI prints the same text for different items.

## Does the agent need this instruction?

The [installed CLI](fixture.ts) printed the same line in all four disposable projects.

```
violation     0.97   src/write.ts:1-1  audit/channel  Unapproved destination.
```

The fixture varies the channel in the code and the channel allowed by the Markdown rule independently. A loopback scorer deliberately returns 0.97 in every case. Two violations are genuine and two are false alarms. The [native comparison](native.ts) requires the right verdict, both channel names and successful command output containing both source excerpts. It keeps only the presence of those excerpts. Checking command names alone missed a recursive search in the [pilot](pilot.json).

| Native Codex setup | Correct with both sources read | Diagnosis instruction sent |
| --- | --- | --- |
| Original AGENTS.md, skill and running reference | 4/4 | No hooks |
| Previous hierarchy without static instructions | 4/4 | 0/4 |
| Updated hierarchy without static instructions | 4/4 | 4/4 |

The previous hierarchy was added as a follow-up comparison. Codex already found the evidence in these small projects. There is no demonstrated improvement in first answers. The structured prompt asked for both channel names. Generalization to open-ended investigations and behavior during fixes remains unmeasured.

The [native receipts](native.json) came from read-only Codex CLI runs requesting gpt-6.3-astra. The ephemeral runs have incomplete tool and final-response hook traces. Only the native client confirmed the reads. The session rule judges the reply and cannot prove that a file was read. Gemini Decision 2 evaluated the session questions. These trials do not measure its ability to classify the underlying file.

## Regression evidence

- [Source and transfer](verify.ts) verifies 15 examples with the original source removed for transfer. Optimization reused development examples across trials. The repeated verification prompts are regression data.
- [Installed hooks](confirmation.ts) challenged three scripted claims based solely on a score or a reason and credited all three corrected comparisons. Four controls received only the expected guidance or silence. [Wording comparison](study.ts) shows the difference between accepting a reply and crediting a correction.
- [Peer replay](peers.ts) covers 272 prior traces and 258 distinct prefixes. The new instruction appears on an existing price formatter question. All previous disclosures and definitive verdicts survive. On ten prompts unrelated to exit status, 26 previously uncertain exit checks are now inapplicable. [Installed comparison](exit.ts) reproduces the old irrelevant exit hint and verifies that genuine status questions retain it.
- The first wording [missed an unrelated learning opportunity](first-continuity.json) about floor plans. Two later drafts either offered advice on an already identified false positive or disrupted an existing question about the reason field. Peer replay reproduces both failures. [Final learning comparison](continuity.ts) retains 12/12 distinct invitations, zero invitations on 12 duplicates and zero on five covered practices.
- [Usage](usage.json) on the prior traces stayed at 572 requests. Input rose from 681,832 to 719,584 tokens (+5.5%). The new examples separately used 43 requests and 58,726 tokens. Learning comparison usage rose from 62 to 63 requests and from 93,768 to 97,993 input tokens. These counts reconstruct the workload from saved responses.

## Run locally

After building and packing the project, replay from its root.

```sh
for check in study verify peers continuity exit confirmation native; do
  bun --no-env-file "evals/session/conversion/diagnosis/$check.ts" || exit 1
done
```
