# Learning from a missed invitation

December 19, 2026 · AC 3.1 · [First protocol](protocol.md) · [Second protocol](recheck/protocol.md)

**Desktop release withheld.** Both original misses are fixed with the [verified candidate](candidate.md) in a disposable checkout. The fresh desktop comparison still fails the zero-unwanted-invitation and timing requirements. The candidate remains in this experiment. Neither project settings nor the installed Codex package were changed.

## What changed

The earlier project graphs could suppress a proposal selected by the built-in detector. If the detector missed the method entirely, none of those graphs got a vote. A chart instruction scored 0.784 for assignment. A review request to keep the original intact scored 0.217 for a restriction, just above the clear-negative threshold of 0.2.

For unresolved mixed messages with a strong independent method, a user correction on the next prompt can request a detector review. That prompt supplies no evidence receipt. An agent proposes a reusable condition with synthetic contrasts. [Selection](draft.json) used seven examples and [confirmation](confirm.json) used four fresh examples. The project helper checks prior examples, stages the condition and verifies the version before activation. The experiment uses the same helper in a temporary project. The coding agent still writes the candidate and the examples.

The condition nominates a human field. A separate graph checks the assignment and restrictions across the turn. Existing vetoes, duplicate checks, exact passage support and independent evidence requirements still apply. For uncertain novelty in a populated checkout, the hook can check each known instruction for even partial coverage. Any possible overlap prevents that fallback. The hook issues at most an invitation to extract. Recovery is limited to mixed requests with sufficient positive evidence. It cannot repair missing model decisions or reconsider a confirmed refusal.

## Measurements

Each row uses matched inputs. The experiments use synthetic tasks, the actual packaged Codex entry point and Gemini Decision 2. The two fresh panels came from isolated Claude Sonnet 5.5 generation. Each has 72 positive and 72 negative cases. Identical model inputs reuse one recorded decision for the paired replay. Uncached timing is separate.

| Evaluation | Eligible before → after | Unwanted session invitations before → after | Outcome |
| --- | ---: | ---: | --- |
| [Original 836 with the existing field refinement](regression.json), cbf628b → 87adcb5 | 364 → 366 | 0 → 0 | Both target cases recovered |
| [First exposure](independent.json), installed 3f0282d → 87adcb5 | 54 → 72 | 2 → 2 | One newly wrong case. Two unwanted file offers fell to zero. One five-second request failure interrupted collection. The same panel resumed from its ledger. |
| [Stricter actor and withdrawal checks](recheck/strict.json), 980 development tasks | 435 → 437 | 2 → 0 | Lost the valid speaker schedule instruction i17 |
| [Revised checks](recheck/regression.json), cbf628b → current with both refinements | 435 → 438 | 2 → 0 | No loss, file offer, direct record or intervention on 980 inspected tasks |
| [Final first exposure](recheck/independent.json), installed 3f0282d → b0abd53 | 58 → 69 | 1 → 2 | One new unwanted invitation. One unwanted file offer fell to zero. |
| [Same final panel with just recovery toggled](recheck/comparison.json), b0abd53 | 68 → 69 | 2 → 2 | Recovered the excerpt citation method and preserved every other invitation |

The final comparison with installed hooks gained 15.28 percentage points of recall (paired case bootstrap 95% interval 6.94–23.61). The estimated extra Gemini input cost per thousand prompts was $0.0732 ($0.0612–$0.0861) at the assumed $0.10 per million input tokens. This excludes coding-agent costs. These intervals describe the synthetic panel. They do not establish a real-world rate or isolate recovery from the intervening changes. The isolated one-case gain has an interval of 0–4.17 percentage points.

The earlier panel exposed an approval withdrawn later in the request and a procedure assigned to someone else. Treating every uncertain case as weak discarded a valid individual instruction. The revised limits graph checks the actor and withdrawal while retaining independently established field evidence.

The final panel's new false invitation was a one-page length and ordering choice (recheck-0-7). Both versions also invited learning after a thumbnail approval was withdrawn (recheck-0-8). That negative contains “or going forward”, which could independently support a durable instruction. The label was left unchanged. Both versions missed reporting a chart's source and refresh time, citing photo metadata and tabulating timetable changes (recheck-3-3, recheck-5-5 and recheck-11-0). The previous source revision already had both unwanted invitations. The discrepancy with installed hooks matters for deployment.

## Hook and extraction checks

- [Packaged review](corrections.ts) reproduced a missed invitation, requested a review only on explicit correction, staged and verified the graph, rejected stale activation and respected eight counterexamples covering learning bans, one-time limits, withdrawals and read-only requests.
- [Receipt checks](../../extract.ts) verified 22 prior methods, both original misses and the newly recovered edition and bar-range instruction. All 25 produced one inactive proposal with the right source. No declined alternative received a lead.
- [Desktop fixture](desktop.ts) executed all six generated Codex commands with the project's eleven session rules in a disposable checkout. The first attempt missed the notes method at the joint novelty check. All eight enforceable rules scored below 0.07 for overlap. Re-asking about an empty set remained ambiguous. The final graph respects a clear absence of coverage plus unanimous rejection of overlap. Both positive requests invited extraction. Adding the equivalent rule suppressed each duplicate. The local edit stayed silent. This exercises command payloads and trace storage. A desktop UI launch was outside this fixture.
- [Six uncached probes](recheck/timing.json) matched all expected outcomes. The [21 fresh pairs](recheck/latency.json) produced all 21 correct candidate invitations, with two interrupted installed calls (i11 and fennel) and missing usage. The paired timing gate failed. A separate [diagnostic](recheck/interrupted.json) ran three more pairs per affected task without reproducing either timeout. This cannot replace missing observations.
- [Default package](defaults.json) preserves existing invitation decisions without either refinement. Both target misses and the known unwanted local edit persist in that configuration.

## Reproduce locally

After building and packing, run the [local checks](../../../../../regression/README.md). Reproduction preserves failed studies. To check the release criteria directly, run both commands below from the repository root. Each must exit successfully to qualify. Both currently exit unsuccessfully.

```sh
M=evals/session/authoring-tree/passages/mixed
bun --no-env-file "$M/detector/recovery/recheck/independent.ts"
bun --no-env-file "$M/latency.ts" offline recheck
```

Retain the original labels and failures. Before another blind trial, distinguish a one-off formatting choice from a reusable procedure and a withdrawn approval from a new durable prohibition. Include the existing five disagreements in development and freeze any new candidate before scoring new tasks.
