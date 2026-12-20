# Prepublication review of 2a62957

[AC 4.2](../../../../docs/design.md#incremental-matching) · [Open findings](../../../../WORK.md) · December 20, 2026

**The request counts reproduced. Two counterexamples limit the reliability claims.** An independent reviewer reproduced the original replay, comparison and CLI results and found both defects. A second reproduction used fresh inference for the operation cases and the packaged viewer for the proposal case.

## Live inference on the existing synthetic example

Four separate Gemini Decision 2 runs used the [eleven events and two rules](../delivery-gemini.ts) in the original order. Each called the assessment engine directly. The records link to per-request attempt counts, reported input tokens and HTTP status, followed by the decisions and replies at each step. Every request had one successful attempt. The original benchmark used recorded scores for the reuse arm. These new runs made fresh calls in every arm.

| Run in execution order | Provider requests | Match requests | Input tokens | Steps agreeing with reuse |
|---|---:|---:|---:|---:|
| [Reuse](warm.json) | 11 | 7 | 2,954 | 11/11 |
| [Reuse disabled](cold.json) | 23 | 19 | 5,433 | 11/11 |
| [Reuse reset at every human prompt](reset.json) | 12 | 8 | 3,156 | 11/11 |
| [Previous engine with supported fields only](previous.json) | 19 | 14 | 4,465 | 8/11 |

The first three runs used identical rules. Only one avoided request came from reuse across prompts. Each run caught the missing heading at step 4, credited its correction at step 5 and respected the waiver. Agreement compares applicability, verdicts, correction credit and emitted replies. It does not measure numerical score equality.

The last row is a diagnostic comparison. The older engine at `6022684` already supported reuse. It lacked `matchWindow` and `checkEvidence`, so those declarations were removed for that run. It missed the intervention and correction. The 23 to 11 comparison isolates reuse within the current engine. It cannot establish the reduction from upgrading, typical cost savings, end-to-end desktop latency or whole-agent spending. These eleven steps form one deliberately constructed conversation.

## What the aggregate checks missed

1. **An unrelated missing result can hide a violation.** Eight [fresh paired examples](challenges.json) alternated which mode ran first. A Read of notes.md either succeeded or returned no success status. A confirmed Edit then changed forbidden test.js or allowed app.js. The instruction matched the human prohibition and required a successful Edit, with verdict evidence limited to requests and results. With an unknown Read status, both Edit verdicts were inconclusive. The controls with a confirmed Read correctly returned violation and pass. Four other cases required JSON and checked only the final reply. Both plain text and valid JSON were classified correctly under both Read statuses. The two modes agreed on 8/8 cases and each met 6/8 expectations. No stale pass appeared. [The evidence gap](../../../../session/engine.ts#L285) applies to [all checks using that event kind](../../../../session/engine.ts#L333).
2. **The optimizer can count uncertainty as validation.** In a disposable copy of [the installed fixture](../delivery.ts), keep the first two examples unchanged. Give the held-out prompt unique text and return 0.5 on every Match call in that session. Both recorded events had unknown applicability and inconclusive verdicts. Diagnostics still offered one proposal with three fewer match checks. [The comparison](../../../../timeline/trace-refinement.ts#L53) accepts unchanged unknowns after discovery. It runs when Diagnostics opens, considers narrowing matching to prompts and never activates the proposal.

The development checkout had six registered hooks, current installed scripts and viewer, and capture enabled. A human prompt received guidance. The live audit also flagged incomplete evidence, including collaboration tool outcomes without recognized success status. None of the 17 tracked session rules used the new optional windows or verdict scopes. This check provides no basis for a general claim about everyday desktop coverage.

## Reproduction scope

In a disposable checkout of `2a62957`, run the following offline checks after installing dependencies. The 352 checkpoints compare with `6022684` and include multiple assertions on individual steps. The 21 CLI runs compare with the older compatibility reference `9f4cfc1`. Neither count represents independent end-user tasks.

```sh
bun --no-env-file install --frozen-lockfile
bunx tsc --noEmit
bun --no-env-file run build
bun --no-env-file pm pack --ignore-scripts --quiet
bun --no-env-file evals/session/regression/delivery-gemini.ts
bun --no-env-file evals/session/regression/delivery.ts
bun --no-env-file evals/session/regression/compare.ts "$(git rev-parse 6022684)"
bun --no-env-file evals/session/cli.ts
```

For the new live measurements use the same event loop as the delivery benchmark, calling `withModel` separately in each arm and passing the live ask function directly into `assess`. Count provider requests using `withTrace`. Clear the saved scores on a prompt following incomplete history, and at every prompt for the reset and previous runs. The comparison above is a single observation per setting. The counterexamples are targeted diagnostic probes selected after review.
