# Who performs the check?

Freeze this second independent sample on December 17, 2026 before scoring. The [first sample](feature-holdout.md) showed that six verification requests never reached the additional questions and two previously detected methods were lost. Those cases now belong to development. Keep the earlier evidence separate and score this cohort only after the next implementation freezes.

The [96 new prompts and labels](actor-holdout.ts) have SHA-256 `80a4587a9874ae261cd40d2029f2dd584536156f123b5c2d8c6929b23be910a2`. An agent separate from the implementation author created them and withheld them from development. Any further tuning requires another fresh cohort.

## Comparison

Compare the live handoff in the first revision (SHA-256 `e95fab1201fb58821f25d7421f7ecf3fe04e386504e4d289a7498777b68537de` of session/learning.ts) with its successor. Apply the [first protocol](feature-holdout-protocol.md) unchanged for the sampling design, execution settings and decision thresholds. Keep the two comparisons separate.

The 16 new task families each include four matched prompts. The first assigns one concrete method to the assistant and the second assigns several. Some checks use short phrases such as “try it” followed by a specific example. The next two prompts put similar steps into the product. Each family also has two other sessions. Across all families, expect a review on 32 method requests, two standing instructions and two corrections. Require silence on 32 product controls, five one-offs or waivers, six restricted or quoted instructions, five discussions or changes of intent, four greetings, four routine tasks and four trivial edits.

Count one nonempty review message per session at most. Run independent Gemini Decision 2 requests per arm with a five-second limit per arm and 250,000 reported input tokens for this sample. Keep partial observations. Measure paired method recall change, resampling whole families 5,000 times with seed 91427 for nearest-rank 95% intervals. Require a lower endpoint of at least five percentage points, 29/32 or more method hits, all four standing instructions and corrections, zero lost positives, zero unwanted reviews, complete answers, and upper endpoints no higher than 500 ms added p95 latency and $0.01 added estimated cost per 1,000 prompts. Publish every miss, regression and unwanted review.

This [AC 3.1](../../docs/design.md#phase-4) study measures whether the coding agent receives a review message with empty memory. Extraction, activation and reminders during subsequent work are outside its scope.
