# Session impact replay

[AC 6.1 and AC 6.2](../../docs/design.md#phase-6) passed on deterministic fixtures on December 17, 2026. The [saved observations](impact.json) show the counts by rule version and the audit references used by the dashboard.

Run from the project root with Bun after installing dependencies.

```sh
bun evals/session/impact.ts | diff -u evals/session/impact.json -
```

The [replay](impact.ts) creates an isolated checkout, sends four normalized PR operations through the hook assessment with scripted decision answers, simulates receipt of each instruction and reads the authenticated loopback dashboard. A separate assessment follows a proposal, its result, Stop and a successful follow-up to count a post-action correction. Additional observations cover repeated feedback, unavailable details and empty denominators. No network model, private session, actual PR or live host participates. The run used Bun 1.4.4 on macOS arm64 and the 0.12.0 working tree based on `9f4cfc1`. The two replay outputs matched exactly.

| Check | Expected | Observed |
| --- | --- | --- |
| AC 6.1, four PRs | Four disclosures, 1/4 initial compliance, three interventions, 1/3 verified corrections | 4/4 simulated deliveries, 1/4 first passes, three interceptions, one confirmed ready creation |
| AC 6.1, unresolved cases | Abandonment and unknown result stay in the denominator | Two unresolved. Redelivery, a different successful action and changed obligation, version and session added no credit |
| AC 6.2, follow-up | One post-action correction and one later independent repeated correction | One of each. Repeating feedback in the original session or duplicating it in the later session added nothing |
| AC 6.2, audit | Preserve first breach, intervention and later pass for both corrections | Both references reconciled. Aging one version by 90 days left both lifetime counts intact and one visible sample |
| AC 6.2, unavailable rates | Separate pending, uncertain and missing evidence | One each. Zero conclusive initial decisions and zero interventions |
| Access and minimization | Refuse an unauthenticated read and omit excluded data | HTTP 403. The counter file contained none of the checked prompt, session or PR target markers |

For the visual check, run `bun timeline/server.ts` and open **View example**. In Chromium 159.0.8154.6 at 1366 and 375 pixels, choosing **7 days** showed the four PR opportunities. Expanding **ready-for-review** showed the draft proposal, interception and successful ready creation. The dashboard labeled delivery receipts unavailable. Loading the AC 6.2 rows with the aged sample removed showed “Detail unavailable for 1 correction.” and dashes for both empty denominators.

The date range uses the day each obligation first applied. Timing a retry across midnight cannot move the later pass outside its denominator. The three newest samples per version within 90 UTC days use a small vocabulary of event categories and short fingerprints. The local counter database keeps opaque obligation keys and verdicts until deleted. Its audit references cannot reconstruct raw prompts, tool arguments or responses. This replay measures accounting under supplied decisions. It provides no estimate of real agent behavior or causal improvement.
