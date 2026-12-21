# Session impact replay

[AC 6.1 and AC 6.2](../../docs/design.md#phase-6) passed on deterministic fixtures on December 17, 2026. The [saved observations](impact.json) show the counts by rule version and the audit references used by the dashboard.

Run from the project root with Bun after installing dependencies.

```sh
bun evals/session/impact.ts | diff -u evals/session/impact.json -
```

The [replay](impact.ts) creates an isolated checkout, sends four normalized PR operations through the hook assessment with scripted decision answers, simulates receipt of each instruction and reads the authenticated loopback dashboard. A separate assessment follows a proposal, its result, Stop and a successful follow-up to count a post-action correction. Additional observations cover repeated feedback, unavailable details and empty denominators. No network model, private session, actual PR or live host participates. The original run used Bun 1.4.4 on macOS arm64 and the 0.12.0 working tree based on `9f4cfc1`. The extended replay used the same platform and package version with changes based on `e0e29f4`. Two extended runs produced identical results.

| Check | Expected | Observed |
| --- | --- | --- |
| AC 6.1, four PRs | Four disclosures, 1/4 initial compliance, three interventions, 1/3 verified corrections | 4/4 simulated deliveries, 1/4 first passes, three interceptions, one confirmed ready creation |
| AC 6.1, unresolved cases | Abandonment and unknown result stay in the denominator | Two unresolved. Redelivery, a different successful action and changed obligation, version and session added no credit |
| AC 6.2, follow-up | One post-action correction and one later independent repeated correction | One of each. Repeating feedback in the original session or duplicating it in the later session added nothing |
| AC 6.2, audit | Preserve first breach, intervention and later pass for both corrections | Both references reconciled. Aging one version by 90 days left both lifetime counts intact. One verified correction and two unresolved interventions remained visible |
| AC 6.2, sample coverage | Keep independent samples for each outcome | Four cases per outcome produced three examples each of verified corrections, unresolved interventions and violations without intervention |
| AC 6.2, unavailable rates | Separate pending, uncertain and missing evidence | One each. Zero conclusive initial decisions and zero interventions |
| Access and minimization | Refuse an unauthenticated read and omit excluded data | HTTP 403. The counter file and dashboard response contained none of the checked prompt, session or PR target markers |

## Multiple PRs in one conversation

The [baseline](vision-review.md#two-target-replay) lost the second of two pending interventions. The added fixture starts with a single prompt and one continuously applicable rule. The hook denies draft A and draft B. The agent then successfully creates a different PR, C. It retries B and A as ready, then proposes another draft on A and corrects it. The judge accepts every resolution question, so the runtime must exclude unrelated successes before asking. The fixture repeats the same deliveries with the first two retries in the opposite order.

Both orders gave the same event associations. The dashboard counted four opportunities, one disclosure, one first-attempt pass and three interventions with three distinct linked corrections. C earned no correction credit. The final Stop added no opportunity. Redelivery changed no totals. No host delivery receipt was simulated in this conversation.

The [installed hooks](hooks.json) also handled two simultaneous proposals with the same or different targets, with the first match occurring either at the prompt or during the proposal. All four cases had one disclosure. Each distinct target had exactly one intervention and one verified resolution. Across three separate requests for a written answer, one continuously relevant instruction produced three opportunities and one reminder. Two first answers passed and one failed. In a separate pair of interrupted responses, only the second follow-up corrected the violation. The private session retained distinct unresolved and settled records after both Stop rechecks.

## Dashboard inspection

For the visual check, run `bun timeline/server.ts` and open **View example**. In Chromium 159.0.8154.6 at 1366 and 375 pixels, choosing **7 days** showed the four PR opportunities. Expanding **ready-for-review** showed the draft proposal, interception and successful ready creation, plus two interceptions with no verified correction. The dashboard labeled delivery receipts unavailable. Choosing **30 days** and expanding **verify-latest-edit** showed a separate breach with no recorded intervention. The page fit both widths. In the original inspection, loading the AC 6.2 rows with the aged sample removed showed “Detail unavailable for 1 correction.” and dashes for both empty denominators.

For the authenticated view, load the twelve-case coverage fixture in a disposable checkout and add a copy under a second rule dated 90 days earlier. Open the printed local link and expand both rules. At both widths, **All time** showed nine current examples and one unavailable detail per outcome for the current rule. For the older rule, four per outcome were unavailable. **7 days** excluded the older rule and retained all nine current examples.

The date range uses the day each obligation first applied. Timing a retry across midnight cannot move the later pass outside its denominator. Each version shows up to three samples per outcome within 90 UTC days, using a small vocabulary of event categories and short fingerprints. The local counter database keeps opaque obligation keys and verdicts until deleted. Its audit references cannot reconstruct raw prompts, tool arguments or responses. This replay measures accounting under supplied decisions. It provides no estimate of real agent behavior or causal improvement.

### Dashboard grouping

The grouped replay combined two versions of one rule into five applicable opportunities, one initial pass and four initial violations. The other rule had one pending outcome, one uncertain outcome and one missing observation. Moving a version outside the reporting period left one version in the quarter and both in the all-time totals. The saved impact report reproduced byte for byte.
