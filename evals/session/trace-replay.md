# Comparing session decisions in the dashboard

**All 400 comparisons on the overlapping branches and all 157 correction events reproduced the original decisions.** These are fixed histories with recorded scores from Gemini Decision 2. Changing guidance in the replay cannot tell us what the coding agent would have done afterward.

December 18, 2026 · Bun 1.4.4 · [Replay backend](../../timeline/trace-replay.ts) · [Runner](trace-replay.ts) · [Design](../../docs/design.md#phase-6)

## Method

The runner rebuilt in-memory traces from two earlier experiments. It verified the provider inputs against recorded digests before accepting any score. It ran the same comparison code as the dashboard and checked matched rules, guidance, verdicts, interventions and linked resolutions on each event. The original journals stayed unchanged. The exercise checks part of AC 4.1, 4.2, 6.1 and 6.2. Host delivery, new provider measurements and live-agent behavior are outside these results.

The [overlapping branch study](branch-report.md) supplies five prefixes per subject, 20 subjects and two recorded traversal strategies. Each capture gets two replays. The 400 observations therefore come from 20 distinct tasks. All 94 graph nodes remained visible at each step, including the 30 pruned children.

| Replay strategy | Matched original outcomes | Model questions evaluated from records | Prior match scores reused in the engine |
| --- | ---: | ---: | ---: |
| Full traversal | 200/200 | 13,960 | 0 |
| Incremental | 200/200 | 3,800 | 10,160 |

The [correction ledger](correction.json) supplied 30 additional histories. The comparison preserved all 15 blocks and four verified resolutions. With verdict confidence raised to 1, 45 of 157 event outcomes changed. Later observations remain fixed to the actual history even where the proposed interception changed.

## Evidence boundaries

- Raising match confidence to 0.97 changed four of the timezone picker's five events. The fifth became unavailable because the rule set for a follow-up compatibility question had changed.
- Changing the shared verification rule's condition, parent and evidence changed ordered question groups. Across five events, 305 answers could no longer be supplied offline. Repeating an unchanged question with different peers can change its score. An unavailable comparison earns no change or preservation credit.
- Removing a recorded batch at the initial prompt left that event and its dependent comparisons unavailable. A later answer cannot fill an earlier gap.
- In a separate simulated Antigravity sequence, the successful edit left verification pending. The next valid channel supplied it exactly once. A stale channel and a repeated delivery supplied nothing.

## Fresh scoring with a loopback provider

The runner used only synthetic project data and a local System One endpoint with deterministic replies for this section. Five invalid requests, including absent consent and cyclic and missing parents, produced zero network requests. No offline replay made a request.

| Scenario | Observation |
| --- | --- |
| New named model and edited verification rule | 11 requests. The proposed rule appeared at the first prompt and stayed silent after the successful edit. All five event outcomes changed. |
| Provider unavailable | Four requests with unknown usage. The event stayed inconclusive. |
| Two configured models | Eight requests. Both provider paths appeared in every score batch. |
| Repeated prompt stress case | Scoring stopped at 512 planned requests. The initial results remained available and the final event was unavailable. |

Reproduce at the repository root with `bun --no-env-file evals/session/trace-replay.ts`. The exercise runs without project history or external services. Source-ledger replay validates exact semantics. The loopback scenarios check dispatch, recording and limits, with no evidence about model quality or actual charges.
