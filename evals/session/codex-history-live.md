# From two Codex corrections to one intercepted draft

On December 17, 2026, Gemini Decision 2 evaluated a synthetic PR convention through the packaged history importer, review scripts and installed Codex hook commands. The rule became eligible after two independent sessions and active after verification. The impact database credited the correction only after a successful result linked to the revised request.

This exercise covers parts of [AC 2.1, 2.3, 3.1, 3.2, 5.2 and 6.1](../../docs/design.md#phased-implementation-plan). The [fixture](codex-history-live.ts) supplied the principle, draft, labels and simulated host events. It ran in a disposable checkout with no remotes and isolated user settings. Only the decision model was live. The exercise used no personal history, desktop app, coding service or real pull request.

## Observations

| Step | Result |
| --- | --- |
| First Codex `item_completed` user message | An annotation yielded exactly its human correction. The candidate had one historical source, stayed inactive and was ineligible for verification. |
| Second session | A structured clarification answer yielded exactly its human correction and matched the existing candidate. Two independent sources made it eligible. It stayed inactive. |
| Two reimports, each with a duplicate file | Each assessed two messages, reported three duplicates and returned zero new leads. The candidate stayed byte-identical. |
| Development | All ten labels matched across two pairs of draft and ready requests, an explicit draft exception and a review-only near miss. The rule stayed inactive. |
| Verification | All 14 labels matched across eight traces, including a pair withheld until verification. The exact draft became active with no historical impact records. |
| Fresh simulated sessions | An unrelated prompt received no output. A PR creation prompt received “Create pull requests ready for review.” once. |
| Tool requests and result | The installed hook denied the draft and returned no output on the ready retry. Neither request earned correction credit. The successful result linked to the retry earned one correction on the original violation. |

The harness rejects selected text, question and identifier markers before sending requests. It also checks for a marker in raw tool output. These checks cover the fixture's marked fields. A single scripted retry cannot measure how often a coding agent would independently revise its proposal.

## Reproduction and accounting

Run `bun --no-env-file evals/session/codex-history-live.ts` from the repository root with dependencies installed and the package archive built and packed. The exact original archive selects the [original ledger](codex-history-live.json). Other builds use the [live practice ledger](codex-history-practices.json). Replay consumes scores only when each phase and SHA-256 digest of the serialized request bodies match. It requires every batch to be consumed and compares all observations. `archiveChanged` reports a package digest difference separately from the replay checks.

Both runs used Bun 1.4.4 and package 0.12.0. The original archive's SHA-256 was `f02fd179b190bee71ae364dfa655e56efb8337ec289caa9a272495c0b90b85a1`. The build with live practice discovery had SHA-256 `c897aab38c8171d552e1eda5d5bf36250e2267560b95e446906773ea234f1f9b`. Both activated the same rule with SHA-256 `b2816f671aeee3f3eaa3de5818e283098589ad962bd4957520258b27570a0ad3`.

An initial harness attempt stopped while reading the first candidate through a stale file handle. Reopening the generated file fixed the read. The prompts, labels and decisions stayed unchanged. Both initial batches matched the completed run exactly. The original recording retains both attempts.

The first replay after adding live practice discovery stopped at the unrelated prompt because its serialized feedback request had changed. A fresh Gemini Decision 2 run on the frozen fixture reproduced every observation, including the 14 verification labels. Offline replay consumed all 52 fresh batches. Only the unrelated and relevant prompt classification requests changed. Each gained four questions and 425 input tokens. Neither required an extra request on these two prompts. The [separate live workflow](live-flow.md) exercises multi-practice extraction and later disclosure.

| Attempt | Gemini requests | Questions | Reported input tokens |
| --- | ---: | ---: | ---: |
| Original interrupted run | 2 | 9 | 932 |
| Original complete run | 52 | 134 | 18,703 |
| Complete run with live practice discovery | 52 | 142 | 19,553 |
| Total | 106 | 285 | 39,188 |

For a separate live replication, use a disposable copy with the built package archive and `codex-history-live.json`, leaving `codex-history-practices.json` absent in that copy. With `GEMINI_API_KEY` configured, run `bun evals/session/codex-history-live.ts live`. The runner checks the study inputs against the original signature and refuses to replace a completed recording.
