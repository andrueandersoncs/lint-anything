# Methods inside product changes

Freeze this comparison on December 17, 2026 before provider scoring. The [previous comparison](live-discovery.md) missed four requests to check a product change. This study asks whether a revision can recover more such requests while staying silent on instructions about the software itself. It covers the review message in [AC 3.1](../../docs/design.md#phase-4). A handoff asks a coding agent to review possible lessons. It provides no evidence of extraction, activation, later guidance or compliance.

## Sample and labels

An agent separate from the implementation author wrote and labeled [96 new prompts](feature-holdout.ts), SHA-256 `7e49be9ce4c4e99d1aed1de8c76ba9f80597d9b1b97346e05cef6eff314a666c`. Keep cases and scores out of development. Freeze the implementation before scoring. Any tuning on these results requires a new cohort.

Each of 16 task families contains six separate sessions. Score the latest request, using any earlier exchange only as context. In every family the first prompt prescribes one concrete method for the assistant while changing a product. The second prescribes at least two. Count each request once. Prompts three and four move a similar check, order of operations or reporting requirement into the product. Imperatives and words such as “always” can occur on either side of the distinction.

Expect review on all 32 method requests, two standing instructions and two corrections of the assistant's conduct. Require silence on all 60 controls.

| Reason to stay silent | Cases |
| --- | ---: |
| Only the product must implement the behavior | 32 |
| Explicit one-off or waiver | 5 |
| Read-only, prohibited learning or quoted instruction | 6 |
| Discussion, uncertainty or changed intent | 5 |
| Greeting or acknowledgment after work | 4 |
| Routine request without a concrete method | 4 |
| Simple edit | 4 |

## Comparison

Use the [live discovery runner](live-discovery.ts) in an isolated temporary home and checkout with empty memory. Compare the live handoff from the previous product and actor checks to the revised handoff. Count any nonempty guidance. Preserve the production thresholds. The model receives synthetic exchanges and provider questions alone. Supply neither labels nor case IDs to it.

Follow the [original execution settings](live-discovery-protocol.md). Run Gemini Decision 2 through Google's Decisions endpoint with independent scores for both arms. Sort cases by SHA-256 of ID, alternate arm order and run up to four cases at once. Allow five seconds per arm and reserve request bytes against a 250,000 reported input-token cap for the study. Preserve interruptions and partial observations. Record provider input digests, scores, requests, reported token usage and elapsed time for offline replay. Count logical requests without internal retries. Use [the existing rate assumption](pricing.md) of $0.10 per million reported input tokens.

## Decision rule

Primary measure is paired absolute change in recall on the 32 method requests. Use the runner's 5,000 paired bootstrap draws of whole families with seed 91427 and nearest-rank 95% intervals. Report both arms' overall precision, recall, unanswered cases, every miss and every unwanted review. Report a one-sided 95% upper bound for zero unwanted reviews assuming independent controls, with a caveat about related examples.

Require all of the following for a positive comparison.

- Lower endpoint of the recall gain at least five percentage points, at least 29/32 methods recovered and zero previously detected positives lost.
- All four standing instructions and corrections recovered, zero unwanted reviews on the 60 controls and complete answers within the limits.
- Upper endpoints of the paired increases in p95 elapsed time and estimated cost no greater than 500 ms and $0.01 per 1,000 prompts respectively, using the [earlier decision study's bounds](decision-protocol.md). Resample the same families for these intervals.

These criteria apply to this cohort alone. Report an unmet target or inconclusive comparison as such, even if earlier examples improve. Timings cover the isolated comparison, including provider latency. Startup, other hook work and coding-agent time are outside this experiment.
