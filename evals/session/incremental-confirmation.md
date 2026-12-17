# Final paired comparison of prompt match reuse

AC 4.2 and 4.4 · December 17, 2026 · base 3344cd8

The [two earlier comparisons](incremental-review.md) found a time benefit and identical errors in both arms. A feature request for a named module sometimes failed to trigger an instruction about future edits. Apply one general [authoring change](incremental-software.ts) in both arms. The parents identify a directive and the module family. Each leaf asks whether the user names that ID as a target, explicitly stating that the rule is useful before editing. The guidance asks the agent to plan for the same conditional changelog update. Questions, reviews, examples and negated targets are excluded. Preserve the original verdict criteria, prompts, labels and engine. No changes to installed rules or model cutoffs.

## Development gate

Before opening the final sample, run E with the planning wording on the 11 tasks missed in either earlier comparison, the eight named-module controls, and all 85 remaining tasks. Require all 208 prefixes exact, 128 prompt disclosures, no read disclosures and no unmetered, unanswered or over-five-second assessments. Earlier unsuccessful variants and all of these measurements stay outside the final comparison. A separate author supplied the final sample without knowing these results.

**Development amendment before opening the sample.** Planning alone produced one extra instruction for a module whose name and number came from two different targets. The revised leaf requires the whole ID to occur as one unit. Run all 104 development sessions with that change, beginning with the previous 11 misses, the additional false match and the same eight controls. Stop this revision early if any of those 20 fail. Keep all requirements above and record the unsuccessful planning run.

## Final sample

Use the [original protocol](incremental-protocol.md) with 48 unseen domains, one cold prompt and one unchanged-evidence read per arm, and no special assignment by verb. Use seed 93167 for the eight balanced blocks. Keep the 1,000 leaves, three profiles, two orders, independent provider responses and 10 million input token cap. Run Gemini Decision 2 once through the schedule. Retain every observation and stop the comparison after this sample regardless of the result. No pooling, replacements or further tuning on these cases.

Use 10,000 paired bootstrap samples within profile and order, seed 71491. Require the lower 95% interval endpoint for total assessment time reduction to be at least 20%. Require upper endpoints for changes in p95 latency and estimated decision cost per 1,000 events of at most +500 ms and +$0.01 respectively. Require zero loss in recall or timely disclosure, zero additional violations or premature passes and exact fixture outcomes in each arm. An incomplete schedule, missing scores, unmetered usage or any prefix over five seconds disqualifies this revision. Independent verification includes comparing full and incremental replay on the same answers and the [installed process checks](incremental-hooks.md). Report the earlier failures separately. Intervals describe one study each, with no adjustment for the successive revisions.

The proposed runtime change applies only to complete prompt-only hierarchies at the single tested Gemini endpoint. Keep the full path for mixed evidence, cascades, incomplete history and configurations outside the tested range. A positive result would support this reuse policy on the measured workloads. It cannot establish a universal optimum, private task accuracy or an end-to-end desktop speedup.
