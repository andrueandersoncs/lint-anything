# Match reuse across installed hook processes

AC 4.2 · December 17, 2026 · package 0.12.0 · Bun 1.4.4

The [runner](incremental-hooks.ts) installs a local archive in a disposable checkout with a private home. It invokes one installed handler per event in a new process. Four synthetic Codex sessions share the checkout and its 1,000 leaf rules under ten parents. Two compatible siblings apply to the same release. The [Bun preload](incremental-hooks-preload.ts) intercepts Gemini-format requests in memory. It accepts only the fixture key and endpoint. The coding client and remote provider are absent. Only synthetic operation descriptions enter the handlers.

**The prototype issued 1,340 fewer primary match questions across 30 processes.** Each of the 30 hook replies was identical to the corresponding baseline reply. The compatibility, verdict and resolution requests also matched. The two runs had the same behavior digest, `f911a560691bad69b46f04a93837fe1546f34a56fc221a9142d9d45ceef9c7b0`. This offline check measures behavior under fixed answers. The [paired provider experiment](incremental-report.md) measures live time and cost separately.

| Measurement | [Full traversal at 3344cd8](incremental-hooks-full.json) | [Prototype](incremental-hooks-candidate.json) |
| --- | ---: | ---: |
| Primary match questions | 3,200 | 1,860 |
| Compatibility questions | 56 | 56 |
| Verdict and resolution questions | 85 | 85 |
| Secondary questions | 2 | 2 |
| Declined match questions | 100 | 100 |
| Draft denials | 1 | 1 |
| Confirmed corrections | 1 | 1 |

The active branch normally asks ten parent questions and 100 leaf questions. Twelve handlers reused all 110 matches and two handlers reused only the ten parents. Each eligible proposal and result still received fresh verdict questions. The draft proposal received a denial and only its successful ready retry earned correction credit. No PR command ran.

## Checks

- Each session and every new prompt starts with fresh matching, including withdrawal, reauthorization, repeated wording and restarting after missing evidence.
- A revised rule must reach the agent. A model change, a cascade, a rule using tool evidence or a missing operation status requires fresh matching. Missing status cannot establish a verdict.
- The responder declines 64 leaf questions in one response and the complementary 36 on the next event. The following handler must reissue all 100 leaf questions together before any reuse of that batch.
- The behavior digest covers each event label, complete hook reply and ordered question content of every compatibility, verdict and resolution request. Both configurations must reproduce the same digest, deny the draft and record one verified correction.

## Storage and timeout observations

The [limits runner](incremental-hooks-limits.ts) used seven prompt-only graphs in the same isolated setup. All leaves in a hierarchy belonged to its single relevant branch to exercise the maximum stored score count. The [20 additional processes](incremental-hooks-limits.json) are separate from the 30-event comparison.

| Parents | Leaves | Prompt match questions | Read match questions | Saved scores |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 1,000 | 1,000 | 1,000 | 0 |
| 1 | 9 | 10 | 10 | 0 |
| 1 | 10 | 11 | 0 | 11 |
| 1 | 1,001 | 1,002 | 1,002 | 0 |
| 3 in a chain | 10 | 12 | 12 | 0 |
| 13 | 100 | 113 | 113 | 0 |
| 12 | 1,000 | 1,012 | 0 | 1,012 |

The chain rejects the second parent and skips the third. The largest snapshot used 28,270 bytes for 1,012 scores with the fixture's short decimal scores. Size depends on the returned probabilities. Holding a compatibility response until its request was aborted returned a silent hook after 5,082 ms including process startup. The private snapshot was cleared. The next handler asked all 1,012 match questions. An interrupt also cleared the snapshot and the following prompt asked all 1,012 again.

## Delayed parent questions

In the [final live comparison](incremental-confirm-report.md), the repeated ten-parent batch took 45.26 seconds during one read. The real installed hook stops waiting much earlier. To check the consequences, a [separate synthetic scenario](incremental-deadline.json) delays exactly that kind of repeated request until cancellation. The harness checks that the repeated parent request has the same digest as it had on the prompt. All other responses are immediate and scripted. The experiment uses the same five-second deadline as the installed hook.

| Event | Full traversal | Incremental |
| --- | --- | --- |
| Initial release request | 110 matches, both instructions delivered | 110 matches, both instructions delivered |
| Read request | 5,098 ms, timed out before verdicts | 102 ms, two compatibility and four verdict questions answered |
| Simulated draft proposal | 5,097 ms, timed out without a denial | 111 ms, two compatibility and four verdict questions answered, draft denied |

These timings include process startup. A silent reply leaves the action to the host's ordinary permission checks. No command was executed. This diagnostic isolates what happens when the repeated match call hangs. It cannot explain the live provider delay, estimate how often it occurs or overturn the [original deadline condition](incremental-protocol.md). A stalled compatibility call still causes the incremental hook to time out, as the separate limits check demonstrates.

## Limits of the prototype

The [patch](incremental-candidate.patch) runs only in the evaluation. It stores numeric scores, hashed keys and a format version in the existing private session row. The experimental filter accepts prompt-only hierarchies with 10 to 1,000 leaves, up to twelve routing nodes and one or two routing levels on the single Gemini Decision 2 endpoint. The live replications studied 1,000 leaves with ten or twelve routing nodes. The storage checks establish no latency benefit for arbitrary depths, smaller graphs or rules using tool evidence.

The implementation review identified two upgrade and retention issues outside the measured path. The revised prototype keys the snapshot by package version and request format revision. Marking the saved format obsolete forced all 1,012 questions to be asked again with the same graph, provider and prompt. An oversized prompt also cleared the scores at reservation time, before the early return for screened text. The revision reproduced every original reply and non-match question. The live assessment comparisons bypass the dispatcher and are unaffected by these storage changes.

## Reproduction

Run `bun --no-env-file evals/session/incremental-installed.ts` with dependencies installed. The [runner](incremental-installed.ts) builds `3344cd8` twice in a temporary directory. It applies the [experimental patch](incremental-candidate.patch) only to the second build. It checks the archived 30 replies for each package, the 20 boundary events and the paired three-event stall scenario before removing the temporary files. The checkout and desktop configuration stay unchanged.

To inspect individual runs, build and pack the checkout under evaluation with `bun run build` and `bun pm pack`. The runner uses the archive at the repository root. Run `bun --no-env-file evals/session/incremental-hooks.ts full` against the baseline archive. The argument describes the expected result and does not change the installed handlers.

The runner checks the SHA-256 fingerprints of both patched files. Each ledger records the original archive hash. Repacked tarball bytes and timeout duration may differ. Run both checks against the prototype archive.

```sh
bun --no-env-file evals/session/incremental-hooks.ts incremental
bun --no-env-file evals/session/incremental-hooks-limits.ts
```
