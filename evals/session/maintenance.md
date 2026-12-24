# Session optimization and restructuring

**Controlled replay with scenario questions.** The [runner](maintenance.ts) builds the current Bun hook and review helper in a temporary directory, invokes them in separate processes and compares synthetic proposals with fixed loopback System One answers. [Recorded results](maintenance.json) establish how the helper chooses and rejects changes. The answers and wording alternatives are scripted. This exercise cannot establish real model accuracy, agent authorship quality, latency or cost.

## AC 3.4 · independent tuning

The initial draft missed all six applicable development prefixes. One alternative overmatched both controls. Two matched all eight labeled prefixes correctly. The original violation criterion detected 0/2 mistakes with applicability supplied. Its replacement detected 2/2, with two passing alternatives. These counts include each distinct prefix once. The helper also surfaced 9/9 pruned positives when a separate parent rejected the branch.

The first combination with perfect isolated scores suppressed an unrelated documentation rule at three prefixes. The helper rejected the combination and chose the next one. The reserved family reached the model only in final review. A subsequent ordinary revision causing the same peer regression left the active version unchanged. The [previous live comparison](decision-report.md) measured a different set of drafts. This replay supplies no comparative claim about service quality.

**Holdout isolation.** The helper rejected a final pair copied from a peer's saved suite with renamed call IDs, then accepted the reserved family. Consolidation rejected the retained rule's used pair and a pair contributed by the retiring rule. A later review also rejected cases that ended at previously scored prefixes of longer peer traces.

## AC 4.2 · reuse after restructuring

In three separate projects the runner installed the bundled scripts under `node_modules`, reviewed two prompt-only children under a new parent, then submitted a prompt and a draft PR proposal in separate hook processes. The two general restructures also rejected attempts to change existing evidence dependencies. The documentation task in the independent optimization test is a prompt case. Its decision persists through the PR command, which contains no description of the task. The duplicate-root check also exercises legacy non-contextual roots.

| Reviewed parent | Prompt match questions | Proposal match questions | Fresh proposal verdict questions | Proposal |
| --- | ---: | ---: | ---: | --- |
| Explicit prompt dependency | 2 | 0 | 2 | Denied |
| Unspecified dependency | 2 | 1 | 2 | Denied |
| Extracted identical prompt-only condition | 1 | 0 | 2 | Denied |

In the first two projects, both child rules ask the same additional question. Removing rule names from the request lets them share an answer. The provider receives one parent and one child question instead of three. Both rules retain their own guidance and both block the draft. Their identical violation and compliance checks require just two provider questions instead of four.

In the third project, two identical roots were factored into one parent. The previous refactor generated a child asking whether the parent condition applied. The event alone cannot answer that question. Each child now records `match: ""`, inherits its router’s decision and priority, and performs only its own effect. The helper requires a single non-contextual router with identical matching evidence and timing. A missing declaration, unknown parent, changed evidence or an ambiguous parent cannot establish a new instruction.

Only the unspecified parent needs a new question when the agent proposes a command. The children still depend on the same prompt. Looking up that prompt by the kind of the current hook caused a cache miss during the first replay. The matcher now uses the selected input to identify the prompt batch. [The rename test](graph-identity.md) also checks that a changed filename cannot reorder these questions.

The helper also replays direct hook disclosure. The original fixture fit three instructions under the former 4,000-character limit. The current fixture fits eleven under the 16,000-character limit. Enlarging the first body delayed the last instruction, even though the judgments were unchanged. Review rejected that proposal before activation. The [native clients](branches-native.md) exercise the actual context channels separately.

## AC 4.3 · organization and regression checks

| Fixture | Expected and observed |
| --- | --- |
| Two unrelated instructions | No startup suggestion. |
| Two differently worded PR conditions and a documentation rule | Suggested only the PR pair. Identical root conditions triggered a separate suggestion with zero requests. |
| 43 nodes across eight sessions | At most 32 summaries per request. All 43 entered at least one comparison. This sample does not guarantee every pair is compared. |
| Equivalent paths and obligations | Extracted a parent, preserved overlapping paths through a nested branch, removed redundant routing nodes and combined equivalent leaves. The surviving rule retained 12 distinct traces including the fresh pair. |
| Ten rejected attempts in the main project | Failed draft, peer regression, pruned positives, scope change, routing miss, cycle and four reused final pairs. All ten left rejection records among 16 review histories. |

The [earlier extraction replay](learning.md) exercises the twelve identical root conditions and restoration. This exercise compares applicability and verdicts at every replayed prefix. Actual context delivery is measured separately by [host receipts](receipt-flat.md).

Reproduce with Bun 1.4.4 and installed project dependencies.

```sh
bunx tsc --noEmit
bun --no-env-file evals/session/maintenance.ts | diff -u evals/session/maintenance.json -
```
