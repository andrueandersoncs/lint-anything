# Can a correction improve the learning detector?

AC 3.1, December 19, 2026. The test case was a suggestion to learn from “No emoji.” The user was declining a headline detail. The local rule should preserve instructions that actually prescribe a method or a standing convention.

## Decision and scope

[The detector](../../../../../../session/learning-rules.md) compiles Markdown conditions to the session matcher. It routes live and historical feedback, file signals, scoped methods, endorsements, restrictions, comparison and novelty. The runtime binds evidence, checks permission, ranks competing proposals, issues references and controls the allowed consequences. The project-level extension points in this experiment cover individual fields, direct instructions and approvals. A project can narrow an invitation on these branches. It cannot create an invitation, change a permission, supply guidance or promote an unrelated practice.

The later [missed invitation study](recovery/README.md) adds a separately verified recovery graph.

The [adopted condition](../../../../../../.lint-anything/learning/field.md) belongs to this project. It asks whether the user chose a detail of this particular deliverable, narrows to content choices, then checks for a local edit with no procedure. A rejected ancestor stops that branch. An uncertain final check withholds the invitation for this field. An independent method in a different field can still qualify. The recorded comparison measures whether an invitation was issued. Extraction, support and activation of a new user practice remain separate decisions.

## Selection and verification

The coding agent supplied synthetic contrasts and candidate wording. The helper selects the first passing graph, checks reserved cases and writes a versioned draft. A second invocation with the frozen version replays prior examples and requires new contrasts before activation. In this repository, qualification uses a disposable directory until both the comparison and fresh examples pass. The 836-case corpus is a development gate for lint-anything itself. Other projects do not receive that corpus with the package.

- The [initial candidates](first.json) produced a [first replay](first-report.json) that removed the unwanted invitation but lost two valid ones, `i17` and `confirm-6-0`. A one-row-per-speaker presentation instruction and grouped release notes were mistaken for local edits.
- A [second graph](second-correction.json) [preserved both](second-report.json). It failed a [reserved comparison example](second-confirm.json) about using the same time interval. The next [selection](rejected.json) also failed. Both rejection paths are executable gates.
- The [selected graph](correction.json) included those failures in development. [Fresh confirmation](confirm.json) supplied two more contrasts. The final packaged hook used the resulting Markdown.
- [Installed replay](installed.ts) exercises the original invitation, a subsequent correction, explicit opt-out and unrelated follow-up controls, staging, confirmation, rejection of stale approval and a new session on the same input. The correction offers a review to the coding agent. This exercise supplies the agent's candidate JSON from checked-in fixtures. It does not measure the rate at which agents independently author good refinements.
- [File classification](files.ts) compared all 4,096 combinations of twelve signal cutoffs, with and without active policies, across four candidate and conflict states. All 32,768 actions, linked IDs and probabilities agreed with the earlier implementation.

## Results

[Paired prompt replay](report.json) compares the packaged hook with `0c418f2` on identical synthetic inputs. All 836 were previously seen, including 68 related contrasts. This is regression coverage. The input digest, model requests and observed differences are pinned. Existing requests use the original Decision 2 responses. New requests used Gemini Decision 2 locally and are recorded by exact input for offline replay.

| Measured outcome | Before | With project refinement |
| --- | ---: | ---: |
| Correct invitations | 364/366 | 364/366 |
| Unwanted invitations | 1/470 | 0/470 |
| New misses | — | 0 |
| Unwanted file suggestions | 0 | 0 |
| Provider requests | 5,325 | 5,354 |
| Reported input tokens | 2,886,828 | 2,892,375 |

Sixteen prompts changed their request sequence. Only the unwanted invitation changed the end result. Both versions missed `confirm-8-1` (export chart data for verification) and `confirm-11-5` (report changes separately). A suppression rule cannot recover these. The gate rejects any new loss, unwanted invitation, direct promotion or block, incomplete receipt, or failure to repair the original case. It keeps the existing upper limit on estimated extra input cost.

Three disjoint synthetic panels were authored by Claude in separate tool-free calls. Each had six local choices and six methods or conventions. The final graph gave the intended field disposition on all 36. The first two panels were inspected during iteration. Only the [last 12](final.json) were fresh for the selected version. These check the individual branch, including its handling of uncertainty. They do not estimate end-to-end recall or prove generalization to real user sessions.

[Six fresh paired hook probes](timing.json) contacted Gemini directly. All six candidate runs completed in 408–1,502 ms. The local edit was suppressed and both earlier losses were preserved. Both arms still missed the same two valid cases. The strict live check therefore failed. The historical timeout did not recur on the single repeat of that prompt. These results do not establish that timeouts are eliminated. The installed desktop hooks were left unchanged.

## Reproduce locally

From the repository root after installing dependencies, run the following commands.

```sh
bun run build
bun pm pack --ignore-scripts --quiet
D=evals/session/authoring-tree/passages/mixed/detector
bun --no-env-file "$D/files.ts"
bun --no-env-file "$D/installed.ts"
bun --no-env-file "$D/qualify.ts"
bun --no-env-file "$D/timing.ts" reproduce
```

Omit `reproduce` on the timing script to enforce its strict live acceptance criteria against the recorded trial. The last two scripts preserve separate regression and qualification verdicts. For new experiments keep a separate copy of the inputs, holdouts, measurements and report. Only explicit `live` runs can request missing Gemini scores. The `qualify.ts` adoption mode (`live adopt`) can create the initial project file only when absent and all regression gates pass. Normal replay checks byte equality with that file.
