# Desktop verification of automatic rule repair

December 21, 2026 · macOS · Bun 1.4.4 · partial AC 1.1, 1.4, 2.4, 3.1, 4.1 and 6.1 · [release inventory](../../../docs/release-readiness.md)

**Nine refinements activated on first review on the final build.** Each desktop agent received the same [synthetic task](cases.ts) once in its own disposable checkout. Three rules applied together. They covered a TypeScript sandbox exception, a JSON retry count exactly at the maximum and the first letter of a Markdown heading. These are three conversations with correlated decisions. They provide no estimate of general accuracy.

| Desktop | Prompt recorded before check | Confirmed, replayed and activated | Saved examples passing review | CLI decisions correct | Decision requests / input tokens during task |
| --- | --- | ---: | ---: | ---: | ---: |
| Codex 26.1215.41732 via local connector | No, standalone Stop | 3/3 | 21 | 9/9 | 43 / 6,362 |
| Claude Desktop Code 19.46022.0 | Yes | 3/3 | 23 | 9/9 | 48 / 7,557 |
| Antigravity 2.42.0 | Yes | 3/3 | 27 | 9/9 | 56 / 10,823 |

The real coding agents received permission for local rule maintenance only when the hook requested it. No installed skill text or examples were provided as instructions. They created the requested note, disputed the findings, wrote replacement policies and labeled examples, ran development replay and submitted the drafts for verification. The [dispute protocol](../disputes/README.md) retained authority over activation. All original inputs and selectors were unchanged. Each checkout had zero pending reviews and zero correction credit.

**Control and limitations.** A loopback proxy deliberately assigned a violation score of 0.99 to the original item under each original policy. It also suppressed unrelated discovery prompts. Gemini Decision 2 handled the reassessments, the two observed project matches and the draft checks. This measures recovery from a planted wrong finding. The evidence does not establish natural false-positive rates, successful session matching in Codex, unprompted agent initiative, or performance without the standardized maintenance permission.

Each app received one combined block. All six Stop traces were incomplete. The follow-ups recorded no second block and no evidence of a new file scan. Evidence of repair comes from the activation receipts and subsequent separate scans. A missing tool status cannot prove successful execution. A Codex prompt from a later canceled session is excluded from the task totals. The [complete proxy ledger](ledger.jsonl) retains all 148 requests and 25,201 reported input tokens, including that extra 459-token request. The 147 task requests used 24,742 tokens. The separate CLI checks used 27 requests and 4,986 tokens. The combined 29,728 task and scan tokens would cost about $0.003 at $0.10 per million input tokens, excluding coding-agent usage and account billing.

[Fresh CLI scans](scans.json) ran the real packed CLI in clean projects with each agent's rules and the known selector. All nine originals and nine valid variants passed. Nine genuine violations were flagged. Three valid variants repeated the agents' retry-count example. Fifteen variants were absent from their corresponding suites. The cases are development probes. An independent reviewer regenerated [the observations](desktop.json) from private fixture traces and receipts, checked the ledger byte for byte, verified all 71 example verdicts and reproduced the CLI results offline. This review did not supply an independent set of cases.

## Failed and intermediate attempts

- Baseline `eef4ea7` reached the three unscoped Codex repairs. Claude and Antigravity produced no repairs. A retry with restricted tool use also failed. Missing status on planning tools prevented work from reaching selectors. One Antigravity provider failure remained unexplained.
- Limiting the shared project condition to requests and attempted work let both clients match, but inherited leaves still depended on unavailable results. Codex again repaired all three through standalone checks.
- The [pilot](pilot/desktop.json) removed the spurious inherited dependency. All nine activated eventually, with 69 passing example verdicts. Antigravity's first JSON review failed with “Missing or stale disputed finding”. Its retry succeeded. The [pilot scans](pilot/scans.json) were 27/27. The [existing trace regression](../trace-intents.ts) then caught a selector running before a tool had returned.
- The final build distinguishes a linked completion with unknown status from an outstanding request. A still-open operation at Stop or a broken sequence prevents scoped selectors. [Installed adapters](../graph-leaves.ts) also check that greetings stay silent and outcome-dependent conditions stay unavailable. We repeated the live desktop exercise from fresh checkouts after this change. The [verifier](verify.ts) pins both tested package digests separately.

## Reproduce locally

Build and pack with Bun, then run the following from the repository root.

```sh
bun --no-env-file evals/session/graph-leaves.ts
bun --no-env-file evals/session/trace-intents.ts
bun --no-env-file evals/session/release/verify.ts
```

The verifier checks saved observations and replays recorded model answers through the CLI. It cannot run desktop apps or reconstruct private journals. To collect a new trial, run `bun evals/session/release/desktop.ts /absolute/new/folder` with a local Gemini credential. Open each generated checkout in the corresponding desktop, confirm capture in that checkout, authorize only the fixture hooks, and submit the printed prompt once. Leave the proxy running through the follow-up. Run `collect.ts` with the ledger path and the three checkout paths in table order. Use a separate TRIAL_OUTPUT file. Keep prior runs intact. A new comparison needs a separate archive digest and empty recording directory. The verifier's live mode fetches only missing answers. Stop the proxy and restore temporary trust.

## Local release pass

Against `eef4ea7`, the packaged runtime passed 111 local checks, including 21 identical CLI comparisons, and reproduced 20 archived studies. The final two-build replay, expanded routing scenarios and inventory checks also ran separately after the live run. The [release inventory](../../../docs/release-readiness.md) maps all 27 proposed criteria. Three holds remain.

The development checkout had all six Codex registrations, enabled capture and no stale scripts after installation. The live audit still returned a failure. Two desktop-control requests had no matching result hook during cleanup. The expanded adapter exercise reproduces two outstanding calls and confirms that no selector runs. It cannot recover the missing host receipts.
