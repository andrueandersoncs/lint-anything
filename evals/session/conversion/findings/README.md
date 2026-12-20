# Explaining lint-anything reports

Three practices from [running.md](../../../../skills/lint-anything/references/running.md#L23) now share one condition for questions about report format. Passing items appear only in the summary (line 23). A finding's reason comes from the rule's shared criteria.true (line 36). Checks count items (line 37). Only the meaning of the reason field was verified. Diagnosing a particular finding needs separate evidence.

The coding agent selected the passages and wrote [scoped practices and examples](practices.ts). This recovered two passages skipped by automatic discovery and a narrower reading of the previously unsupported draft for line 36. [Verification](verify.ts) checked the text against the source with Gemini Decision 2, removed the source and skill, then replayed the three practices together on 24 examples. No AGENTS.md was present. The final graph contains 24 enforceable rules and seven routing conditions.

**Withheld** — Line 35 asks how to locate a rule file. For web/names, the model gave conflicting judgments on a path missing web/. None of the candidate criteria reliably rejected that path. The original failure remains in verification. The [subsequent lookup comparison](../lookup/README.md) resolved this on flat names and names with one or two directories.

## Regression checks

- [Peer replay](peers.ts) compared the same 224 prior examples (199 distinct prefixes) before and after the change. All prior decisions and disclosures were preserved. Four alternative layouts changed 10, 4, 6 and 3 decisions respectively. The [record](usage.json) keeps each discrepancy. One broader parent led to guidance about lint output on a price formatting request.
- [Learning continuity](continuity.ts) starts with confirmed practices and checks whether to invite extraction. Both graphs invited all 12 distinct practices, including the [previously missed travel example](../commands/README.md#learning-continuity), and suppressed all 12 duplicates. Among three paraphrases of the additions, the previous graph invited one and the expanded graph invited none. This isolates the overlap check. It does not measure discovery or automatic activation.
- [Packaged Codex hooks](installed.ts) ran synthetic turns without either instruction file or the skill references. The first wording missed correction credit twice, the next two versions once each. We added the full failed sequence to development examples. The final graph delivered guidance, blocked the wrong answer and credited the correction in all four sequences, including the original missed retry. A four-turn conversation switched from reasons to compiler diagnostics to two concurrent questions about counts and passes to a greeting. Only the first and third turns received guidance.
- [Confirmation](confirmation.ts) matched 11/11 expected outcomes on new author-written cases after selection. These cover six correct or incorrect replies on the new branches, two on exit status and three unrelated requests.
- [Paired Codex runs](native.ts) used gpt-6.3-astra in isolated projects. With only the rules, 4/4 responses were correct with the expected disclosures. With static instructions available, 3/4 were correct. Codex answered “model” for the reason field without reading the reference. The fourth task was a greeting. This small comparison tests answers only. It cannot establish equivalence for command execution, troubleshooting or other workflows.

## Inference usage

| Replay | Requests | Input tokens |
| --- | ---: | ---: |
| Prior graph on existing examples | 437 | 453,987 |
| Expanded graph on existing examples | 437 | 487,782 |
| Alternative using only the current turn on existing examples | 646 | 509,080 |
| Expanded graph on 24 new examples | 67 | 76,030 |
| Prior graph on 27 learning comparisons | 64 | 87,277 |
| Expanded graph on 27 learning comparisons | 57 | 80,435 |

These totals sum recorded provider usage for the corresponding requests during replay. They exclude the coding agent and development trials. The selected graph increased input tokens on prior examples by 7.4%. Limiting matching to the current turn also preserved the earlier decisions but required 209 more requests.

## Local replay

Build and pack from the repository root first. These checks reuse stored model responses and native outcomes.

```sh
for check in verify peers continuity installed confirmation native; do
  bun --no-env-file "evals/session/conversion/findings/$check.ts" || exit 1
done
```
